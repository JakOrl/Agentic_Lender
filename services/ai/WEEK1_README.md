# Adam — Week 1 delivery

Scope: AI-01 data record, AI-03 saved baseline/evaluation/tests, and agent approach decision. AI-02 remains the existing synthetic fixture; app.py and shared/contracts/ai-schema.md are unchanged.

From the repository root (Python 3.11):

```sh
python3.11 -m venv services/ai/.venv
services/ai/.venv/bin/python -m pip install -r services/ai/requirements-week1-lock.txt
services/ai/.venv/bin/python services/ai/valuation_model.py --data services/ai/data/raw/daft_housing_data.csv
services/ai/.venv/bin/python -m unittest discover -s services/ai/tests -v
services/ai/.venv/bin/python services/ai/app.py
```

Train before running saved-model tests. Raw data and generated models are excluded from Git. The locally trained model lives at services/ai/models/baseline.joblib. It predicts 2024 listing prices, not achieved sales or current appraisals. Reports contain aggregate metrics, source/artifact hashes and package versions; no addresses or row-level dataset are exported.

To predict from the service directory:

```sh
.venv/bin/python -c 'from valuation_model import predict_property; print(predict_property("models/baseline.joblib", {"county":"Cork", "sizeSqm":112, "bedrooms":3, "propertyType":"Detached", "berRating":"B2"}))'
```

Only load locally generated trusted joblib files: deserializing an arbitrary model file can execute code.

Week 2: connect model outputs to /valuate, affordability maths, recommendation and combined report; add LangGraph orchestration; agree the generic-house/subtype input issue; define a justified uncertainty method; document the BER rule. Do not use this model alone to make lending decisions.

Review/merge and sharing the approach decision are team-process actions still required. This delivery does not claim those completed.
