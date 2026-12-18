//==================================================================
// CountyMap (embedded Google map)
// Shows an embedded Google Map of an Irish county, used to show where a
// property is located. Shows nothing if no county is given.
//==================================================================

export default function CountyMap({ county, zoom = 9}) {
    if (!county) return null;

    const query = encodeURIComponent(`County ${county}, Ireland`);

    return (
        <iframe
            key={county}
            title={`Map of County ${county}`}
            src={`https://www.google.com/maps?q=${query}&z=${zoom}&output=embed`} 
            className="w-full h-96 border-0"
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
        />
    );
}
