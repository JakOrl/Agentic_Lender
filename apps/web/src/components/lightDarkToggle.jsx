//==================================================================
// LightDarkToggle (theme switch)
// The sun and moon switch that lets the user choose between the light and
// dark theme. The choice is remembered in the browser and applied by adding
// or removing a "light" class on the page, which the stylesheet reacts to.
// It is hidden when printing.
//==================================================================

import { useEffect, useState } from "react";

//==================================================================
// Works out which theme to start with. Uses the saved choice if there is
// one, otherwise follows the device's light or dark preference, and returns
// "light" or "dark".
//==================================================================

function getInitialTheme() {
    try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

//==================================================================
// Renders the two-way switch. Keeps the current theme, applies it to the
// page and saves it whenever it changes. Takes no props.
//==================================================================

export default function LightDarkToggle() {
    const [theme, setTheme] = useState(getInitialTheme);

    useEffect(() => {
        document.documentElement.classList.toggle("light", theme === "light");
        try {
            localStorage.setItem("theme", theme);
        } catch {}
    }, [theme]);

    return (
        <div className="light-dark-toggle print:hidden">
            <div className="radio-div">
                <input 
                    type="radio" 
                    id="light" 
                    name="theme" 
                    value="light" 
                    className="radio"
                    checked={theme === "light"}
                    onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                />

                <label htmlFor="light" className="light-dark-toggle-button">
                    <img src="/icons/sun.svg" alt="sun" className="ldtb-image" />
                </label>

                <input 
                    type="radio" 
                    id="dark" 
                    name="theme" 
                    value="dark" 
                    className="radio"
                    checked={theme === "dark"}
                    onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                />

                <label htmlFor="dark" className="light-dark-toggle-button">
                    <img src="/icons/moon.svg" alt="moon" className="ldtb-image" />
                </label>
            </div>
        </div>
    )
}