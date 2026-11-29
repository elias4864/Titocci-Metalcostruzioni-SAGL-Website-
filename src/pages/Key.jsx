import { useContext } from "react";
import { ThemeContext } from "../pages/context/ThemeContext.js";

function Key({ text, type = 0, area = "", onClick }) {
    const theme = useContext(ThemeContext);

    const classNames = [
        "key",
        `theme-${theme}-key`,
        type !== 0 && `key-type-${type}`,
        type !== 0 && `theme-${theme}-key-type-${type}`,
        area && `key-area-${area}`,
        area && `theme-${theme}-key-area-${area}`,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <button
            type="button"
            className={classNames}
            onClick={onClick}
        >
            <p className="key-text">{text}</p>
        </button>
    );
}

export default Key;