const fields = [
  ["koi_period", "Orbital period", "days", "9.49", 0],
  ["koi_duration", "Transit duration", "hours", "2.96", 0],
  ["koi_depth", "Transit depth", "ppm", "615.8", 0],
  ["koi_prad", "Planet radius", "Earth radii", "2.26", 0],
  ["koi_teq", "Equilibrium temperature", "K", "793", 0],
  ["koi_insol", "Insolation flux", "Earth = 1", "93.59", 0],
  ["koi_model_snr", "Signal-to-noise", "ratio", "35.8", 0],
  ["koi_steff", "Star temperature", "K", "5455", 0],
  ["koi_slogg", "Star surface gravity", "log10 cm/s2", "4.467", null],
  ["koi_srad", "Star radius", "Solar radii", "0.927", 0],
  ["koi_impact", "Impact parameter", "dimensionless", "0.146", 0]
];

const form = document.querySelector("#prediction-form");
const fieldsContainer = document.querySelector("#prediction-fields");
const errorsContainer = document.querySelector("#form-errors");

fieldsContainer.innerHTML = fields.map(([key, label, unit, example, minimum]) => `
  <label class="field" for="${key}">
    <span class="field-label">${label}</span>
    <span class="input-wrap">
      <input id="${key}" name="${key}" type="number" inputmode="decimal"
             step="any" placeholder="${example}" ${minimum === 0 ? 'min="0"' : ""} required>
      <span class="unit">${unit}</span>
    </span>
  </label>
`).join("");

function showView(viewName) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelector(`#${viewName}-view`).classList.add("active");
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.view === viewName);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

document.querySelector("#fill-example").addEventListener("click", () => {
  fields.forEach(([key, , , example]) => {
    document.querySelector(`#${key}`).value = example;
  });
});

document.querySelector("#try-again").addEventListener("click", () => showView("predict"));

async function loadMeta() {
  try {
    const response = await fetch("/api/meta");
    if (!response.ok) return;
    const data = await response.json();
    document.querySelector("#model-accuracy").textContent = `${(data.accuracy * 100).toFixed(1)}%`;
  } catch (_) {
    document.querySelector("#model-accuracy").textContent = "Unavailable";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorsContainer.hidden = true;
  errorsContainer.innerHTML = "";

  const payload = Object.fromEntries(new FormData(form).entries());
  const missing = fields.filter(([key]) => payload[key] === undefined || payload[key].trim() === "");
  if (missing.length) {
    errorsContainer.innerHTML = `<strong>Missing values</strong><ul>${missing.map(([, label]) => `<li>${label} is required.</li>`).join("")}</ul>`;
    errorsContainer.hidden = false;
    return;
  }

  const button = document.querySelector("#predict-button");
  button.disabled = true;
  button.querySelector("span").textContent = "Analyzing...";

  try {
    const response = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();

    if (!response.ok) {
      errorsContainer.innerHTML = `<strong>Please correct the values</strong><ul>${data.errors.map((error) => `<li>${error}</li>`).join("")}</ul>`;
      errorsContainer.hidden = false;
      return;
    }

    document.querySelector("#result-label").textContent = data.label;
    document.querySelector("#result-label").className = `result-label ${data.is_planet ? "planet" : "false-positive"}`;
    document.querySelector("#result-icon").className = `result-icon ${data.is_planet ? "planet" : "false-positive"}`;
    document.querySelector("#result-summary").textContent = data.is_planet
      ? "The observations strongly match the model's confirmed-planet pattern."
      : "The observations align more closely with the model's false-positive pattern.";
    document.querySelector("#planet-probability").textContent = `${data.p_planet}%`;
    document.querySelector("#fp-probability").textContent = `${data.p_fp}%`;
    document.querySelector("#planet-bar").style.width = `${data.p_planet}%`;
    document.querySelector("#fp-bar").style.width = `${data.p_fp}%`;
    document.querySelector("#submitted-values").innerHTML = data.inputs.map(([label, value]) => `
      <div class="submitted-row"><span>${label}</span><strong>${value}</strong></div>
    `).join("");
    showView("result");
  } catch (_) {
    errorsContainer.innerHTML = "<strong>Unable to analyze</strong><ul><li>The server could not process the request.</li></ul>";
    errorsContainer.hidden = false;
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Run prediction";
  }
});

loadMeta();
