/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./resources/**/*.blade.php",
        "./resources/**/*.js",
        "./resources/**/*.jsx",
        "./resources/**/*.vue",
    ],
    theme: {
        extend: {
            colors: {
                cream: "#f5eddf",
                coffee: "#3f3028",
                olive: "#87955e",
            },
            fontFamily: {
                sans: ["Poppins", "Arial", "sans-serif"],
                serif: ["Cormorant Garamond", "Georgia", "serif"],
            },
            keyframes: {
                "cart-arrive": {
                    "0%": { opacity: "0", translate: "0 12px" },
                    "100%": { opacity: "1", translate: "0 0" },
                },
            },
            animation: {
                "cart-arrive": "cart-arrive 350ms ease-out",
            },
        },
    },
    plugins: [],
};
