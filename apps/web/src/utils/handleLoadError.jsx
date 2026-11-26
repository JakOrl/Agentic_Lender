export function handleLoadError(err, navigate, setError) {
    if (err.status === 401 || err.message === "Not signed in") navigate("/login");
    else if (err.status === 403) setError("You don't have access to this application.");
    else if (err.status === 404) setError("Application not found.");
    else setError(err.message);
}