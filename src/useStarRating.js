import { useState, useEffect, useCallback } from "react";

export function useStarRating(initialRating = 5, maxStars = 5) {
    const [rating, setRating] = useState(initialRating);
    const [hoverRating, setHoverRating] = useState(0);

    // Falls der Startwert von aussen geändert wird (z. B. beim Öffnen eines Modals)
    useEffect(() => {
        setRating(initialRating);
    }, [initialRating]);

    const handleMouseEnter = useCallback((index) => {
        setHoverRating(index);
    }, []);

    const handleMouseLeave = useCallback(() => {
        setHoverRating(0);
    }, []);

    const handleClick = useCallback((index) => {
        setRating(index);
    }, []);

    const isFilled = useCallback(
        (index) => {
            const activeValue = hoverRating > 0 ? hoverRating : rating;
            return index <= activeValue;
        },
        [hoverRating, rating]
    );

    const stars = Array.from({ length: maxStars }, (_, i) => i + 1);

    return {
        rating,
        hoverRating,
        stars,
        handleMouseEnter,
        handleMouseLeave,
        handleClick,
        isFilled
    };
}