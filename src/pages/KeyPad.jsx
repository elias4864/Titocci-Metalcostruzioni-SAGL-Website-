import React from "react";
import Key from "./Key.jsx";

function Keypad({
                    addChar,
                    delChar,
                    reset,
                    handleOperator,
                    handleEquals,
                    handleSquare,
                    handleSqrt,
                    handlePercent
                }) {
    return (
        <>
            <Key text="7" onClick={() => addChar(7)} />
            <Key text="8" onClick={() => addChar(8)} />
            <Key text="9" onClick={() => addChar(9)} />
            <Key text="DEL" type={1} onClick={delChar} />

            <Key text="4" onClick={() => addChar(4)} />
            <Key text="5" onClick={() => addChar(5)} />
            <Key text="6" onClick={() => addChar(6)} />
            <Key text="+" onClick={() => handleOperator("+")} />

            <Key text="1" onClick={() => addChar(1)} />
            <Key text="2" onClick={() => addChar(2)} />
            <Key text="3" onClick={() => handleOperator("-")} />
            <Key text="-" onClick={() => handleOperator("-")} />

            <Key text="." onClick={() => addChar(".")} />
            <Key text="0" onClick={() => addChar(0)} />
            <Key text="/" onClick={() => handleOperator("/")} />
            <Key text="x" onClick={() => handleOperator("*")} />

            <Key text="x²" onClick={handleSquare} />
            <Key text="%" onClick={handlePercent} />
            <Key text="√" onClick={handleSqrt} />

            <Key text="RESET" type={1} area="reset" onClick={reset} />
            <Key text="=" type={2} area="equals" onClick={handleEquals} />
        </>
    );
}

export default Keypad;