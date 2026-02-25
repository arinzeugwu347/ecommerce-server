import js from "@eslint/js";

export default [
    js.configs.recommended,
    {
        files: ["**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "commonjs",
            globals: {
                process: "readonly",
                __dirname: "readonly",
                require: "readonly",
                module: "readonly",
                console: "readonly",
                next: "readonly",
                res: "readonly",
                req: "readonly",
                express: "readonly",
                exports: "readonly",
                Buffer: "readonly",
                setImmediate: "readonly",
                setInterval: "readonly",
                setTimeout: "readonly"
            }
        },
        rules: {
            "no-unused-vars": ["warn", { "argsIgnorePattern": "^(req|res|next)$" }],
            "no-undef": "error"
        }
    },
    {
        ignores: ["node_modules/**"]
    }
];
