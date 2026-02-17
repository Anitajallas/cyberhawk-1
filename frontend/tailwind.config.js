/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                // "CIA/Tactical" Palette
                slate: {
                    850: '#1e293b', // Deep background
                    900: '#0f172a', // Darker background
                    950: '#020617', // Almost black
                },
                cyan: {
                    400: '#22d3ee', // HUD Blue
                    500: '#06b6d4',
                },
                amber: {
                    400: '#fbbf24', // Warning/Alert
                },
                emerald: {
                    400: '#34d399', // Success/Safe
                },
                // Custom "Agency" Colors
                agency: {
                    dark: '#0a0a0a',
                    panel: 'rgba(20, 25, 40, 0.7)',
                    border: 'rgba(100, 116, 139, 0.3)',
                    highlight: '#38bdf8', // Light Blue Highlight
                }
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
                mono: ['JetBrains Mono', 'monospace'], // For that data/terminal look
            },
            animation: {
                'fade-in-up': 'fadeInUp 0.5s ease-out',
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
            },
            keyframes: {
                fadeInUp: {
                    '0%': { opacity: '0', transform: 'translateY(10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                }
            }
        },
    },
    plugins: [],
}
