import json
import math
import os

import joblib
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
UI_FOLDER = os.path.join(BASE, "UI")
app = Flask(__name__)

# Load the saved ANN pipeline (preprocessing + neural network) and metadata
MODEL = joblib.load(os.path.join(BASE, "model", "ann_pipeline.joblib"))
META = json.load(open(os.path.join(BASE, "model", "meta.json")))
FEATURES = META["features"]  # same feature order as training

# Form field definitions: label, hint, minimum allowed value
FIELDS = {
    "koi_period":    ("Orbital period (days)", "e.g. 9.49", 0),
    "koi_duration":  ("Transit duration (hours)", "e.g. 2.96", 0),
    "koi_depth":     ("Transit depth (ppm)", "e.g. 615.8", 0),
    "koi_prad":      ("Planet radius (Earth radii)", "e.g. 2.26", 0),
    "koi_teq":       ("Equilibrium temperature (K)", "e.g. 793", 0),
    "koi_insol":     ("Insolation flux (Earth = 1)", "e.g. 93.6", 0),
    "koi_model_snr": ("Transit signal-to-noise", "e.g. 35.8", 0),
    "koi_steff":     ("Star temperature (K)", "e.g. 5455", 0),
    "koi_slogg":     ("Star surface gravity (log10 cm/s^2)", "e.g. 4.467", None),
    "koi_srad":      ("Star radius (Solar radii)", "e.g. 0.927", 0),
    "koi_impact":    ("Impact parameter", "e.g. 0.146", 0),
}
FIELD_LIST = [(k, *FIELDS[k]) for k in FEATURES]


def validate(form):
    """Return (values dict, errors list). Rejects empty, non-numeric, NaN/inf and negative values."""
    values, errors = {}, []
    for key, label, _hint, minimum in FIELD_LIST:
        raw = str(form.get(key) or "").strip()
        if raw == "":
            errors.append(f"{label} is required.")
            continue
        try:
            val = float(raw)
        except ValueError:
            errors.append(f"{label} must be a number (got '{raw}').")
            continue
        if math.isnan(val) or math.isinf(val):
            errors.append(f"{label} must be a finite number.")
        elif minimum is not None and val < minimum:
            errors.append(f"{label} cannot be negative.")
        else:
            values[key] = val
    return values, errors


@app.route("/")
def home():
    return send_from_directory(UI_FOLDER, "index.html")


@app.route("/ui/<path:filename>")
def ui_assets(filename):
    return send_from_directory(UI_FOLDER, filename)


@app.route("/api/meta")
def meta():
    return jsonify({"accuracy": META["accuracy"], "features": FEATURES})


@app.route("/predict", methods=["GET", "POST"])
def predict():
    if request.method == "GET":
        return send_from_directory(UI_FOLDER, "index.html")

    form = request.get_json(silent=True) if request.is_json else request.form
    values, errors = validate(form or {})
    if errors:
        return jsonify({"errors": errors}), 400

    # One-row DataFrame with the training feature order; the saved pipeline then
    # applies the same imputing / log / scaling steps used in training.
    row = pd.DataFrame([[values[f] for f in FEATURES]], columns=FEATURES)
    proba = MODEL.predict_proba(row)[0]
    is_planet = bool(proba[1] >= 0.5)
    return jsonify(
        label="Confirmed Planet" if is_planet else "False Positive",
        is_planet=is_planet,
        p_planet=round(float(proba[1]) * 100, 1),
        p_fp=round(float(proba[0]) * 100, 1),
        inputs=[(l, values[k]) for k, l, _h, _m in FIELD_LIST],
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 7860)), debug=False)
