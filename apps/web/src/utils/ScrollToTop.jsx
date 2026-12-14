//==================================================================
// ScrollToTop (route helper)
// A component with no visual output. Placed inside the router, it scrolls
// the window back to the top each time the URL path changes, so a new page
// never opens part-way down.
//==================================================================

import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return null;
}