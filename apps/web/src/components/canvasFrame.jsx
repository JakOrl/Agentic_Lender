import { useEffect, useRef } from "react";

export default function CanvasFrame({
    src,
    frameCount,
    fps = 25,
    className = "",
    reverseOnHover = true,
}) {
    const canvasRef = useRef(null);
    const directionRef = useRef(1);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let cancelled = false;
        let animationId;
        let lastTime = 0;
        let accumulator = 0;
        let frameIndex = 0;

        const frames = Array.from({ length: frameCount }, (_, i) => {
            const image = new Image();
            image.src = `${src}/frame-${String(i + 1).padStart(4, "0")}.webp`;
            return image;
        });

        Promise.all(
            frames.map(
                (image) =>
                    new Promise((resolve, reject) => {
                        image.onload = resolve;
                        image.onerror = () => reject(new Error(image.src));
                    })
            )
        )
            .then(() => {
                if (cancelled) return;

                canvas.width = frames[0].naturalWidth;
                canvas.height = frames[0].naturalHeight;

                const frameDuration = 1000 / fps;

                function animate(timestamp) {
                    if (cancelled) return;

                    if (!lastTime) lastTime = timestamp;

                    const delta = Math.min(timestamp - lastTime, 100);
                    lastTime = timestamp;
                    accumulator += delta;

                    while (accumulator >= frameDuration) {
                        frameIndex =
                            (frameIndex + directionRef.current + frameCount) %
                            frameCount;

                        accumulator -= frameDuration;
                    }

                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(frames[frameIndex], 0, 0);

                    animationId = requestAnimationFrame(animate);
                }

                ctx.drawImage(frames[0], 0, 0);
                animationId = requestAnimationFrame(animate);
            })
            .catch((err) => {
                console.error(`Could not load frame ${err.message}`);
            });

        return () => {
            cancelled = true;
            cancelAnimationFrame(animationId);
        };
    }, [src, frameCount, fps]);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={className}
            onPointerEnter={
                reverseOnHover ? () => { directionRef.current = -1; } : undefined
            }
            onPointerLeave={
                reverseOnHover ? () => { directionRef.current = 1; } : undefined
            }
        />
    );
}