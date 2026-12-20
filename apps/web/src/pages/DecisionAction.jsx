//==================================================================
// Decision Action (page)
// The page where an underwriter signs off an application. It shows the
// AI committee's advisory recommendation and a form to approve or decline
// with notes, plus a green proof confirmation when the property may
// qualify for the Green Mortgage discount. Submitting sends the decision
// to the server, which returns the final APR and discount, shown in place
// of the form. Once approved, a button leads back to the dossier to mint
// the loan note.
//==================================================================

import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, apiPost, getOrNull } from "../services/api";
import { NOT_VALUED, label } from "../utils/format";
import { handleLoadError } from "../utils/handleLoadError";

//==================================================================
// GREEN_REASONS
// Plain-language explanations for why the Green Mortgage discount was
// or was not applied, keyed by the reason code the server returns.
//==================================================================

const GREEN_REASONS = {
  applied: "Green discount applied.",
  ber_not_eligible: "No discount: the BER rating is not eligible.",
  no_certificate: "No discount: the property has no BER certificate reference.",
  not_confirmed: "No discount: the BER certificate was not confirmed.",
};

//==================================================================
// DecisionAction
// The page component. Loads the application, its property, the AI
// report and the AI decision, holds the form state, and renders either
// the decision form or the result of the submitted decision. The form
// is only enabled while the application is awaiting underwriter sign-off.
//==================================================================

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
    //==================================================================
    // load
    // Fetches the application, then its property, then the agent report
    // and AI decision together. Missing optional records come back as
    // null. Any failure is passed to the shared load-error handler.
    //==================================================================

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

  //==================================================================
  // handleSubmit
  // Sends the underwriter's decision, notes and green proof confirmation
  // to the server. On success it stores the result and updates the
  // application status. A missing sign-in redirects to login, a 403 shows
  // an underwriters-only message, and other errors are shown as they are.
  //==================================================================
  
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
      <hr className="data-hr"/>
      <p className="description">Borrower: {application.borrowerId}</p>
      <p className="description pb-4">Status: {label(application.status)}</p>

      <p role="note" className="description">Sign off an application.</p>

      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        <h2>Committee Decision (AI Recommendation)</h2>
        {aiDecision ? (
          <div>
            <p><strong>{label(aiDecision.decision)}</strong></p>
            <p>{aiDecision.reasoningSummary || NOT_VALUED}</p>
            {Array.isArray(aiDecision.conditions) && aiDecision.conditions.length > 0 && (
              <ul className="list-disc pl-5">
                {aiDecision.conditions.map((c, i) => (
                  <li key={i}>
                    {c.type && <strong>{label(c.type)}: </strong>}
                    {c.description}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p>{NOT_VALUED}</p>
        )}
        <p className="description">Advisory only. An underwriter makes the final decision.</p>
      </div>

      {!canDecide && !result && (
        <p role="note" className="text-[1.12rem] text-red-500 my-6">
          {label(application.status) === "AI_Deliberated"
            ? ""
            : "This application can't be approved right now. It must be AI Deliberated, and this one is " +
              label(application.status) + "."}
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
              className="action-button-signup mr-2"
              type="button"
              onClick={() => navigate(`/audit-console/${applicationId}`)}
            >
                Back to Audit Console
            </button>
            <button
              className="action-button-signup"
              type="button"
              onClick={() => navigate(`/loan-dossier/${applicationId}`)}
            >
                Back to Loan Dossier
            </button>
          </div>
        </form>
      )}

      {application.status === "Underwriter_Approved" && (
        <div className="p-3 white-card-shadow light:black-card-shadow w-fit">
          <button className="action-button-login" onClick={() => navigate(`/loan-dossier/${applicationId}`)}>
            Go to dossier to mint
          </button>
        </div>
      )}
    </div>
  );
}