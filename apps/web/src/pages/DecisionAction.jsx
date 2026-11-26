import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, apiPost, getOrNull } from "../services/api";
import { NOT_VALUED, eur, pct, label } from "../utils/format";
import { handleLoadError } from "../utils/handleLoadError";

const GREEN_REASONS = {
  applied: "Green discount applied.",
  ber_not_eligible: "No discount: the BER rating is not eligible.",
  no_certificate: "No discount: the property has no BER certificate reference.",
  not_confirmed: "No discount: the BER certificate was not confirmed.",
};

export default function DecisionAction() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [report, setReport] = useState(null);
  const [aiDecision, setAiDecision] = useState(null);
  const [error, setError] = useState("");

  const [decision, setDecision] = useState("");
  const [notes, setNotes] = useState("");
  const [greenProofConfirmed, setGreenProofConfirmed] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        const [rep, dec] = await Promise.all([
          getOrNull(`/applications/${applicationId}/agent-report`),
          getOrNull(`/applications/${applicationId}/decision`),
        ]);

        setApplication(app);
        setProperty(prop);
        setReport(rep);
        setAiDecision(dec);
      } catch (err) {
        handleLoadError(err, navigate, setError);
      }
    }
    load();
  }, [applicationId, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);

    const body = {
      decision,
      notes: notes.trim() === "" ? undefined : notes,
      greenProofConfirmed: decision === "Underwriter_Approved" ? greenProofConfirmed : undefined,
    };

    try {
      const res = await apiPost(`/applications/${applicationId}/underwriter-decision`, body);
      setResult(res);
      setApplication((prev) => ({ ...prev, status: res.status }));
    } catch (err) {
      if (err.status === 401 || err.message === "Not signed in") {
        navigate("/login");
      } else if (err.status === 403) {
        setSubmitError("Only underwriters can make this decision.");
      } else {
        setSubmitError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!application || !property) return <div className="data-page"><p>Loading...</p></div>;

  const canDecide = application.status === "AI_Deliberated" && !result;
  const greenEligible = report?.underwritingStrategist?.greenMortgageEligibleProvisional === true;

  return (
    <div className="data-page">
      <h1 className="data-h1">Decision Action: {applicationId}</h1>
      <p className="description">Borrower: {application.borrowerId}</p>
      <p className="description pb-4">Status: {application.status}</p>

      <div className="white-card-shadow light:black-card-shadow p-3 mb-4">
        <h2>AI Recommendation</h2>
        {aiDecision ? (
          <div>
            <p><strong>{label(aiDecision.decision)}</strong></p>
            <p>{aiDecision.reasoningSummary || NOT_VALUED}</p>
            {Array.isArray(aiDecision.conditions) && aiDecision.conditions.length > 0 && (
              <ul>
                {aiDecision.conditions.map((c, i) => (
                  <li key={i}>{c.description}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p>{NOT_VALUED}</p>
        )}
        <p className="description">
          Requested {eur(application.requestedAmount)} against a verified LTV of{" "}
          {pct(report?.valuation?.verifiedLtv)}.
        </p>
      </div>

      {!canDecide && !result && (
        <p role="note" className="text-[19px] text-red-500 my-6">
          {application.status === "AI_Deliberated"
            ? ""
            : "This application can't be approved right now. It must be AI Deliberated, and this one is " +
              application.status + "."}
        </p>
      )}

      {result ? (
        <div className="white-card-shadow light:black-card-shadow p-3 mb-4" role="status">
          <h2>{result.status === "Underwriter_Approved" ? "Approved" : "Declined"}</h2>
          {result.status === "Underwriter_Approved" && (
            <>
              <p>Base APR: {result.baseApr}%</p>
              <p>Green discount: {result.discountBasisPoints} basis points</p>
              <p>Final APR: {result.finalApr}%</p>
              <p>{GREEN_REASONS[result.greenDiscountReason] || label(result.greenDiscountReason)}</p>
            </>
          )}
        </div>
      ) : (
        <form className="white-card-shadow light:black-card-shadow p-3 mb-4" onSubmit={handleSubmit}>
          <h2>Decision</h2>
          <div className="radio-div mb-4 opac-animation">
            <input
              type="radio"
              id="approve"
              name="decision"
              value="Underwriter_Approved"
              className="radio"
              checked={decision === "Underwriter_Approved"}
              onChange={() => setDecision("Underwriter_Approved")}
              disabled={!canDecide}
              required
            />
            <label htmlFor="approve" className="radio_text">Approve</label>
            <input
              type="radio"
              id="decline"
              name="decision"
              value="Declined"
              className="radio"
              checked={decision === "Declined"}
              onChange={() => setDecision("Declined")}
              disabled={!canDecide}
              required
            />
            <label htmlFor="decline" className="radio_text">Decline</label>
          </div>

          <h2>Notes</h2>
          <div className="mb-6">
            <textarea
              name="notes"
              id="notes"
              placeholder={decision === "Declined" ? "Reason for declining (required)" : "Thoughts?"}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canDecide}
              required={decision === "Declined"}
            ></textarea>
          </div>

          {greenEligible && (
            <div className="checkbox-div">
              <input
                type="checkbox"
                id="greenProofConfirmation"
                name="greenProofConfirmed"
                checked={greenProofConfirmed}
                onChange={(e) => setGreenProofConfirmed(e.target.checked)}
                disabled={!canDecide}
              />
              <label htmlFor="greenProofConfirmation" className="checkbox-label">
                Green Proof Confirmed (BER {property.berRating}, certificate{" "}
                {property.berCertificateRef || "not provided"})
              </label>
            </div>
          )}

          {submitError && <p role="alert">{submitError}</p>}

          <div>
            <button type="submit" className="action-button-login mr-2" disabled={!canDecide || submitting}>
              {submitting ? "Submitting..." : "Submit Decision"}
            </button>
            <button
              className="action-button-signup"
              onClick={() => navigate(`/audit-console/${applicationId}`)}
            >
                Back to Audit Console
            </button>
          </div>
        </form>
      )}

      {application.status === "Underwriter_Approved" && (
        <button className="action-button-login" onClick={() => navigate(`/loan-dossier/${applicationId}`)}>
          Go to dossier to mint
        </button>
      )}
    </div>
  );
}