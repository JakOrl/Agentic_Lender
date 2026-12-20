//==================================================================
// Loan Dossier (page)
// The full read-out for one mortgage application, opened from the
// Pipeline. It loads the application, its property, the AI valuation,
// the agent report, the committee decision and the loan note, then lays
// them out as cards: overview, valuation, loan breakdown, affordability
// and DTI, decision, APR breakdown and the minted loan note. It also
// lets an underwriter mint the loan note once approved, lets anyone
// verify the note against the ledger, and links to the Audit Console
// and Stress Test pages.
//==================================================================

import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiGet, apiPost, getOrNull } from "../services/api";

import { NOT_VALUED, eur, pct, yesNo, label, apr, date } from "../utils/format";
import { handleLoadError } from "../utils/handleLoadError";
import useRole from "../utils/useRole";
import { summariseAffordability, summariseApr, summariseValuation } from "../utils/dossierLogic"; 

import Lifecycle from "../components/lifecycle";
import { Card, Row } from "../components/table";
import CountyMap from "../components/countyMap";
import PriceRange from "../components/priceRange";

//==================================================================
// REASONS
// Plain-English explanations for each Green Mortgage discount outcome,
// keyed by the reason code the backend saves on the application
//==================================================================

const REASONS = {
  applied: "Green Mortgage discount applied.",
  ber_not_eligible: "No discount: the property's BER rating is below the B3 cut-off.",
  no_certificate: "No discount: no BER certificate reference is on file.",
  not_confirmed: "No discount: the underwriter did not confirm the BER certificate.",
};

//==================================================================
// Notes
// Renders a list of text notes as a bulleted list. Takes an array of
// strings and renders nothing at all if the array is empty.
//==================================================================

function Notes({ items }) {
  if (!items.length) return null;
  return (
    <ul className="description list-disc pl-5">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

//==================================================================
// LoanDossier
// The page component. Reads the application id from the URL, holds the
// loaded records and the mint and verify state, and renders every
// section of the dossier. Sections that depend on the AI report or on
// a loan note only appear when that data exists.
//==================================================================

export default function LoanDossier() {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const { role } = useRole();

  const [application, setApplication] = useState(null);
  const [property, setProperty] = useState(null);
  const [valuation, setValuation] = useState(null);
  const [report, setReport] = useState(null);
  const [decision, setDecision] = useState(null);
  const [loanNote, setLoanNote] = useState(null);
  const [error, setError] = useState("");

  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState("");

  useEffect(() => {
    //==================================================================
    // load
    // Fetches the application, then its property, then the valuation,
    // agent report, decision and loan note together. Missing optional
    // records come back as null. Failures go to handleLoadError.
    //==================================================================

    async function load() {
      try {
        const app = await apiGet(`/applications/${applicationId}`);
        const prop = await apiGet(`/properties/${app.propertyId}`);
        const [val, rep, dec, note] = await Promise.all([
          getOrNull(`/applications/${applicationId}/valuation`),
          getOrNull(`/applications/${applicationId}/agent-report`),
          getOrNull(`/applications/${applicationId}/decision`),
          getOrNull(`/applications/${applicationId}/loan-note`),
        ]);

        setApplication(app);
        setProperty(prop);
        setValuation(val);
        setReport(rep);
        setDecision(dec);
        setLoanNote(note);
      } catch (err) {
        handleLoadError(err, navigate, setError);
      }
    }
    load();
  }, [applicationId, navigate]);

  //==================================================================
  // handleMint
  // Underwriter action: asks the backend to mint the loan note for this
  // application, then updates the status and reloads the note. Sends
  // the user to login if their session has expired, otherwise shows
  // the error under the button.
  //==================================================================

  async function handleMint() {
    setMintError("");
    setMinting(true);
    try {
      const result = await apiPost(`/applications/${applicationId}/mint`, {});
      setApplication((a) => ({ ...a, status: result.status ?? "Funded" }));
      setLoanNote(await getOrNull(`/applications/${applicationId}/loan-note`));
    } catch (err) {
      if (err.status === 401 || err.message === "Not signed in") {
        navigate("/login");
      } else {
        setMintError(err.message);
      }
    } finally {
      setMinting(false);
    }
  }

  //==================================================================
  // handleVerify
  // Asks the backend to compare the saved decision and its audit hash
  // with what is stored on the blockchain, and keeps the result for
  // display. Sends the user to login if their session has expired,
  // otherwise shows the error under the button.
  //==================================================================
  
  async function handleVerify() {
    setVerifyError("");
    setVerifying(true);
    try {
      setVerifyResult(await apiGet(`/applications/${applicationId}/audit/verify`));
    } catch (err) {
      if (err.status === 401 || err.message === "Not signed in") {
        navigate("/login");
      } else {
        setVerifyError(err.message);
      }
    } finally {
      setVerifying(false);
    }
  }

  if (error) return <div className="data-page"><p role="alert">{error}</p></div>;
  if (!application || !property) return <div className="data-page"><p>Loading...</p></div>;

  const v = summariseValuation({ property, valuation, report });
  const a = summariseAffordability(report);
  const r = summariseApr({ application, loanNote, report });
  const isDeclined = application.status === "Declined";

  return (
    <div className="data-page">
            <h1 className="data-h1">Loan Dossier: {application.applicationRef ?? application.applicationId}</h1>
      <hr className="data-hr"/>

      {!report && (
        <p className="description pb-4">
          No AI valuation has been run for this application yet, so the AI sections below are empty.
        </p>
      )}
      
      <div>
        <h2 className="pt-2">Progress Status</h2>
        <Lifecycle status={application.status}/>
      </div>

      <h2 className="mt-4">Info</h2>
      <div className="grid grid-cols-2 gap-4 items-start mb-10">
        <div className="grid gap-8">
          <Card heading="application overview">
            <Row k="Borrower">{application.borrowerEmail ?? application.borrowerId}</Row>
            <Row k="Broker">{application.brokerEmail ?? application.brokerId ?? "Not assigned"}</Row>
            <Row k="Underwriter">{application.underwriterEmail ?? application.underwriterId ?? "Not assigned"}</Row>
            <Row k="Date Created">{date(application.createdAt)}</Row>
            <Row k="Last Updated">{date(application.updatedAt)}</Row>
          </Card>

          <Card heading="property valuation">
            <Row k="Asking Price">{eur(v.asking)}</Row>
            <Row k="Model Value">{eur(v.estimate)}</Row>
            <Row k="Asking vs Model">{v.gapText}</Row>
            <Row k="Asking Price Position">{v.rangePosition ?? NOT_VALUED}</Row>
            <Row k="Model Range">{v.rangeText}</Row>
            <Row k="Prediction Status">{label(report?.valuation?.predictionStatus)}</Row>
            <Row k="Interval">
              {Number.isFinite(report?.valuation?.nominalIntervalCoverage)
                ? `${Math.round(report.valuation.nominalIntervalCoverage * 100)}% nominal, ${label(report.valuation.intervalMethod)}`
                : NOT_VALUED}
            </Row>
            <Row k="Model-based LTV">{pct(report?.valuation?.verifiedLtv)}</Row>
            <Row k="Overvalued?">{yesNo(report?.valuation?.overvalued)}</Row>
            <Row k="Model Version">{valuation?.modelVersion ?? NOT_VALUED}</Row>
          </Card>
        </div>

        <div className="grid gap-8">
          <Card heading="loan breakdown">
            <Row k="Requested Amount">{eur(application.requestedAmount)}</Row>
            <Row k="Term">{application.termYears} years</Row>
            <Row k="Gross Annual Income">{eur(application.grossAnnualIncome)}</Row>
            <Row k="Existing Debt (per month)">{eur(application.existingDebt)}</Row>
            <Row k="Deposit">{eur(application.deposit)}</Row>
          </Card>

          <Card heading="property description">
            <Row k="County">{property.county}</Row>
            <Row k="Type"><span className="capitalize">{property.propertyType}</span></Row>
            <Row k="Bedrooms">{property.bedrooms} Beds</Row>
            <Row k="Size">{property.sizeSqm} m²</Row>
            <Row k="BER">{property.berRating}</Row>
            <Row k="BER Certificate">{property.berCertificateRef ?? "None on file"}</Row>
          </Card>
        </div>
      </div>

      <h2>Asking Price vs Model</h2>
      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        <PriceRange asking={v.asking} estimate={v.estimate} range={v.range} />
        <p className="description">
          The model range is a calibration residual range, not a per-property confidence. Model-based
          LTV is an unverified ratio.
        </p>
        <Notes items={v.limitations} />
      </div>

      <h2>See {property.county}</h2>
      <div className="p-3 white-card-shadow light:black-card-shadow mb-10">
        <CountyMap county={property.county} />
      </div>

      <h2>Affordability & DTI</h2>
      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        {a.hasAffordability && a.repaymentShare !== null ? (
          <div className="progress-bar-div">
            <table>
              <tbody>
                <Row k="Debt-to-gross-income">
                  {a.dtiRatio !== null ? `${(a.dtiRatio * 100).toFixed(1)}%` : NOT_VALUED}
                </Row>
                {a.baseRepayment !== null && (
                  <Row k="Repayment at base APR">{eur(a.baseRepayment)}</Row>
                )}
                <Row k="Stress-tested repayment">{eur(a.repayment)}</Row>
                <Row k="Net disposable surplus">{eur(a.surplus)}</Row>
                <Row k="Income multiple">{a.incomeMultiple !== null ? `${a.incomeMultiple.toFixed(2)}x` : NOT_VALUED}</Row>
                <Row k="Deposit">{eur(a.deposit)}{a.depositShare !== null && ` (${a.depositShare.toFixed(0)}% of declared funds)`}</Row>
                <Row k="Declared purchase funds">{eur(a.declaredFunds)}</Row>
                <Row k="Net income assumed">{yesNo(a.usesAssumedIncome)}</Row>
                <Row k="Living costs assumed">{yesNo(a.usesAssumedCosts)}</Row>
                <Row k="Funding gap">{a.fundingGap !== null ? eur(a.fundingGap) : NOT_VALUED}</Row>
              </tbody>
            </table>

            <div className="flex justify-between font-mono text-sm pt-3">
              <span>stress test repayment: {eur(a.repayment)}</span>
              <span>net disposable surplus: {eur(a.surplus)}</span>
            </div>
            <progress id="dti" max="100" value={a.repaymentShare}>
              {a.repaymentShare}%
            </progress>
            <p className="description">{a.capText}</p>
            {a.withinPrototypeIncomeCap !== undefined && (
              <p className="description">
                Prototype income cap: {yesNo(a.withinPrototypeIncomeCap)} (local
                heuristic, separate from the regulatory check).
              </p>
            )}
            <Notes items={a.notes} />
          </div>
        ) : (
          <p className="description">{NOT_VALUED}</p>
        )}
      </div>

      <h2>Committee Decision (AI Recommendation)</h2>
      <div className="white-card-shadow light:black-card-shadow p-3 my-4">
        {decision ? (
          <div>
            <p><strong>{label(decision.decision)}</strong></p>
            <p>{decision.reasoningSummary || NOT_VALUED}</p>
            {Array.isArray(decision.conditions) && decision.conditions.length > 0 && (
              <ul className="list-disc pl-5">
                {decision.conditions.map((c, i) => (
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

      {application.decidedAt && (
        <div>
          <h2>Underwriter Decision</h2>
          <div className="white-card-shadow light:black-card-shadow p-3 my-4">
            <table>
              <tbody>
                <Row k="Outcome">{isDeclined ? "Declined" : "Approved"}</Row>
                <Row k="Decided">{date(application.decidedAt)}</Row>
                <Row k="Notes">{application.underwriterNotes || NOT_VALUED}</Row>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isDeclined && (
        <div>
          <h2>APR Breakdown</h2>
          <div className="white-card-shadow light:black-card-shadow p-3 my-4">
            {r.hasApr ? (
              <>
                <table>
                  <tbody>
                    <Row k="Base APR">{apr(r.source.baseApr)}</Row>
                    <Row k="Green Discount">
                      {((r.source.discountBasisPoints ?? 0) / 100).toFixed(2)}%
                    </Row>
                    <Row k="Final APR">{apr(r.finalApr)}</Row>
                  </tbody>
                </table>
                {r.source.greenDiscountReason && (
                  <p className="description">
                    {REASONS[r.source.greenDiscountReason] ?? label(r.source.greenDiscountReason)}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="description">
                  The final APR is set when an underwriter approves the application.
                </p>
                {r.hasGreenProvisional && (
                  <table>
                    <tbody>
                      <Row k="Provisionally Green eligible">
                        {yesNo(r.strategist.greenMortgageEligibleProvisional)}
                      </Row>
                      <Row k="Illustrative base APR">{apr(r.strategist.baselineApr)}</Row>
                      <Row k="Proposed discount">
                        {((r.strategist.proposedGreenDiscountBasisPoints ?? 0) / 100).toFixed(2)}%
                      </Row>
                      <Row k="Illustrative discounted APR">
                        {apr(r.strategist.illustrativeDiscountedApr)}
                      </Row>
                      <Row k="BER proof confirmed">{yesNo(application.greenProofConfirmed)}</Row>
                    </tbody>
                  </table>
                )}
                {r.strategist?.greenMortgagePolicyNote && (
                  <p className="description">{r.strategist.greenMortgagePolicyNote}</p>
                )}
                <p className="description">
                  These rates are illustrative. The discount applies only after the underwriter
                  verifies the BER certificate.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {loanNote && (
        <div>
          <h2>Loan Note</h2>
          <div className="white-card-shadow light:black-card-shadow p-3 my-4">
            <table>
              <tbody>
                <Row k="Principal">{eur(loanNote.principal)}</Row>
                <Row k="Term">{loanNote.termYears} years</Row>
                <Row k="APR">
                  {apr(loanNote.apr)}
                  {Number.isFinite(loanNote.aprBasisPoints) && ` (${loanNote.aprBasisPoints} bps)`}
                </Row>
                <Row k="Token id">{loanNote.tokenId}</Row>
                <Row k="Transaction id"><code className="break-all">{loanNote.blockchainTxId}</code></Row>
                <Row k="SHA-256 hash"><code className="break-all">{loanNote.sha256Hash}</code></Row>
                <Row k="Minted">{date(loanNote.mintedAt)}</Row>
              </tbody>
            </table>

            <div className="my-3">
              <button className="action-button-login" onClick={handleVerify} disabled={verifying}>
                {verifying ? "Checking..." : "Verify against ledger"}
              </button>
            </div>
            {verifyError && <p role="alert">{verifyError}</p>}
            {verifyResult && (
              <div role="status">
                <p>
                  <strong>
                    {verifyResult.match ? "Match: record is unchanged." : "Mismatch detected."}
                  </strong>
                </p>
                <table>
                  <tbody>
                    <Row k="Saved decision unchanged">{yesNo(verifyResult.recordMatch)}</Row>
                    <Row k="Audit record matches chain">
                      {verifyResult.chainHash === null ? "Not on chain" : yesNo(verifyResult.chainMatch)}
                    </Row>
                    {Array.isArray(verifyResult.changedFields) && verifyResult.changedFields.length > 0 && (
                      <Row k="Changed fields">{verifyResult.changedFields.join(", ")}</Row>
                    )}
                    <Row k="Checked">{date(verifyResult.checkedAt)}</Row>
                  </tbody>
                </table>
                {verifyResult.chainHash === null && (
                  <p className="description">
                    No hash was found on the ledger. If the local Hardhat node was restarted, the note
                    is no longer on chain.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {role === "underwriter" && application.status === "Underwriter_Approved" && (
        <div className="my-4 p-3 white-card-shadow light:black-card-shadow">
          <button className="action-button-login" onClick={handleMint} disabled={minting}>
            {minting ? "Minting..." : "Mint loan note"}
          </button>
        </div>
      )}

      {role === "underwriter" && mintError && <p role="alert">{mintError}</p>}

        <div className="p-3 white-card-shadow light:black-card-shadow w-fit">
          <button
            className="action-button-login"
            onClick={() => navigate(`/audit-console/${applicationId}`)}
          >
            See Audit Console
          </button>

          {(role === "underwriter" || role === "broker") && (
            <button
            className="action-button-signup ml-3"
            onClick={() => navigate(`/stress-test/${applicationId}`)}
          >
              Stress Test Application
          </button>
          )}
        </div>
    </div>
  );
}
