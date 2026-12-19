---
title: Exoplanet Classifier
emoji: 🪐
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Exoplanet Classifier (Flask + ANN)

A web app that uses an artificial neural network to predict whether a Kepler signal is a **Confirmed Planet** or a **False Positive**.

- **Dataset:** Kepler Objects of Interest (`cumulative.csv`), NASA Exoplanet Archive (public data).
- **Problem:** binary classification (CONFIRMED vs FALSE POSITIVE; CANDIDATE rows are excluded because they have no final label).
- **Model:** scikit-learn `MLPClassifier` (hidden layers 64 and 32, ReLU) inside a pipeline with median imputation, log transform for skewed features and standard scaling. Test accuracy is about 93%.
- **Features (11):** orbital period, transit duration, depth, planet radius, equilibrium temperature, insolation, SNR, star temperature, star surface gravity, star radius, impact parameter. Columns such as `koi_score` and the `koi_fpflag_*` flags are left out on purpose because they leak the answer.

## Project structure

```
app.py                        Flask routes and prediction API
UI/index.html                 Standalone premium interface
UI/styles.css                 UI styling
UI/app.js                     Form and prediction interactions
model/                        Saved ANN pipeline and metadata
model/examples.csv             Example observations
data/cumulative.csv            Kepler training dataset
Kepler_ANN_Training.ipynb      EDA and model training notebook
requirements.txt               Python dependencies
Dockerfile                     Container deployment configuration
```

## Run locally

```bash
git clone https://github.com/Shahzad-dev20/kepler.git
cd kepler
pip install -r requirements.txt
python app.py        # open http://localhost:7860
```

## How to use

1. Open the home page and click **Try a prediction**.
2. Fill in all 11 values (sample rows are in `model/examples.csv`).
3. Click **Predict**. Empty, non-numeric or negative values show an error message.
4. The result page shows the predicted class and both probabilities.

## How prediction works

The form posts to `/predict`. Flask validates the inputs, builds a one-row DataFrame in the training feature order and calls the saved pipeline's `predict_proba`. The pipeline applies the same preprocessing as in training, then the ANN returns class probabilities, which are shown on the result page.

## Deploy on Hugging Face Spaces

Create a new Space, choose the **Docker** SDK, and push this repository to it. The front matter above and the `Dockerfile` handle the rest (port 7860).

## Credits

Data: NASA Exoplanet Archive, Kepler KOI cumulative table. Built with Flask and scikit-learn.
