import { useEffect, useState } from "react";

function getInitialTheme() {
    try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export default function LightDarkToggle() {
    const [theme, setTheme] = useState(getInitialTheme);

    useEffect(() => {
        document.documentElement.classList.toggle("light", theme === "light");
        try {
            localStorage.setItem("theme", theme);
        } catch {}
    }, [theme]);

    return (
        <div className="light-dark-toggle">
            <div className="radio-div">
                <input 
                    type="radio" 
                    id="light" 
                    name="theme" 
                    value="light" 
                    className="radio"
                    checked={theme === "light"}
                    onChange={() => setTheme("light")}
                />
                <label htmlFor="light" className="light-dark-toggle-button">
                    <img src="/icons/sun.png" alt="sun" className="w-5 invert light:invert-0" />
                    Light
                </label>

                <input 
                    type="radio" 
                    id="dark" 
                    name="theme" 
                    value="dark" 
                    className="radio"
                    checked={theme === "dark"}
                    onChange={() => setTheme("dark")}
                />
                <label htmlFor="dark" className="light-dark-toggle-button">
                    <img src="/icons/moon.png" alt="sun" className="w-5 invert light:invert-0" />
                    Dark
                </label>
            </div>
        </div>
    )
}