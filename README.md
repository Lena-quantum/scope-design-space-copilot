# SCOPE Design Space Copilot

The working tool of the project **SCOPE: AI for decision optimisation and learning in architectural design spaces**. It supports decisions in early architectural design in a way that lets the designer and the system both learn. It implements the SCOPE framework (Structure, Curate, Orient, Probe, Evolve) for a housing site in Munich with 2,600 schemes, nine design variables and eleven performance values.

Project 02 by Lena Ehrenreich, Cyber-Human Lab, Institute for Manufacturing, University of Cambridge, September 2025 to November 2026. Supervisors: Prof. Thomas Bohné and Erik Bubík (Cyber-Human Lab, University of Cambridge) and Dr.-Ing. Gerhard Schubert (Chair of Architectural Informatics, Technical University of Munich).

## Open the tool

The tool is the single file `index.html`. It needs no server and no installation. The published page is linked in the About box of this repository (GitHub Pages serves `index.html` from the main branch). To run it offline, download the repository and open `index.html` in a browser. Without an internet connection the page falls back to system typefaces and the 3D view on the design board is unavailable, because three.js is loaded from a content delivery network. Everything else works offline.

On this page the guide answers from rules. The version inside Claude can also answer with a language model.

## What it does

- **Structure** groups 2,600 schemes into four families and shows them on one map.
- **Curate** applies limits and goals, computes the Pareto front and a near-optimal band, and keeps the best scheme for each combination of typology and structure.
- **Orient** is a guide with adjustable initiative and tone that gives one idea at a time.
- **Probe** lets the designer estimate a value before seeing it and keeps a decision journal.
- **Evolve** shows what the designer has learned and what the system has learned about the designer.

Every drawing (site plan, volume, section, floor plan, 3D view) and every value is computed from the same building geometry. The values come from simplified models that illustrate trade-offs. They are not calibrated for planning or approval.

## What the system learns

1. The designer's priorities, from pairwise choices: Bayesian logistic regression on the difference of two schemes' standardised values (an extension of the Bradley–Terry model with a linear utility).
2. The guide style a person finds helpful: Thompson sampling over four styles.
3. The values a person misjudges: the next Probe question follows an upper-confidence-bound rule.

Everything stays in the browser and can be reset in the tool.

## Repository

| Path | Content |
|---|---|
| `index.html` | the built tool |
| `src/` | source: `10-model.js` (geometry and performance models), `55-learn.js` (learning methods), drawings, interface |
| `build.js` | generates the sample from the seed and assembles `index.html` (`node build.js`) |
| `test/` | checks of the geometry and of the learning methods (`node test/model.test.js`, `node test/learn.test.js`) |
| `notebooks/scope_learning_loop.ipynb` | recovery test of the learning loop with simulated designers; runs on a CPU without any API key |

## Reproducibility

The sample is generated from the seed 20250916. In the tool, "Models and sources" recomputes all 2,600 schemes in the browser and compares them with the stored values.

## Sources

The models and methods are documented in the tool under "Models and sources" and in the project report.
