function SadIllustration() {
    return (
        <svg
            viewBox="0 0 240 240"
            className="w-48 h-48 md:w-64 md:h-64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            {/* Soft shadow */}
            <ellipse cx="120" cy="214" rx="64" ry="8" fill="#0a1e42" opacity="0.08" />

            {/* Face */}
            <circle cx="120" cy="112" r="88" fill="#E8EEFF" />
            <circle cx="120" cy="112" r="88" stroke="#0a1e42" strokeOpacity="0.12" strokeWidth="2" />

            {/* Eyebrows (tilted down = sad) */}
            <path d="M74 78 L100 86" stroke="#0a1e42" strokeWidth="5" strokeLinecap="round" />
            <path d="M166 78 L140 86" stroke="#0a1e42" strokeWidth="5" strokeLinecap="round" />

            {/* Eyes */}
            <ellipse cx="90" cy="104" rx="8" ry="10" fill="#0a1e42" />
            <ellipse cx="150" cy="104" rx="8" ry="10" fill="#0a1e42" />
            <circle cx="93" cy="100" r="2.5" fill="#fff" />
            <circle cx="153" cy="100" r="2.5" fill="#fff" />

            {/* Tear */}
            <path
                d="M150 120 C146 128 144 133 144 137 a6 6 0 0 0 12 0 c0 -4 -2 -9 -6 -17z"
                fill="#60A5FA"
            >
                <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 0; 0 10; 0 0"
                    dur="2.4s"
                    repeatCount="indefinite"
                />
                <animate attributeName="opacity" values="1;0.4;1" dur="2.4s" repeatCount="indefinite" />
            </path>

            {/* Frown */}
            <path
                d="M88 162 Q120 136 152 162"
                stroke="#0a1e42"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
            />

            {/* Cheeks */}
            <ellipse cx="72" cy="134" rx="10" ry="6" fill="#F87171" opacity="0.18" />
            <ellipse cx="168" cy="134" rx="10" ry="6" fill="#F87171" opacity="0.18" />
        </svg>
    );
}

export function AppStopped() {
    return (
        <main className="min-h-screen w-full flex flex-col items-center justify-center px-6 py-16 bg-gradient-to-b from-[#f0f4ff] via-white to-[#f0f4ff] text-center">
            <SadIllustration />

            <p className="mt-10 text-xs font-semibold uppercase tracking-[0.3em] text-gray-400">
                Service unavailable
            </p>

            <h1 className="mt-3 text-4xl md:text-6xl font-black tracking-tight text-[#0a1e42]">
                Application Has Been Stopped
            </h1>

            <p className="mt-5 max-w-xl text-base md:text-lg text-gray-500 leading-relaxed">
                We&apos;re sorry, this application is currently not available.
                Please contact the administrator for more information.
            </p>
        </main>
    );
}
