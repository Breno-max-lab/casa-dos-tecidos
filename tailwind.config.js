/** Configuração do Tailwind — gere o CSS com: npm run build:css */
module.exports = {
    content: ['./index.html'],
    theme: {
        extend: {
            colors: {
                crimsonPrimary: '#C92519',
                crimsonDark: '#A31C12',
                crimsonLight: '#FDF2F1',
                pureWhite: '#FFFFFF',
                softSurface: '#F8F9FA',
                neutralBorder: '#E5E7EB',
                charcoal: '#1F2937',
                inkBlack: '#111827',
                mutedSlate: '#6B7280',
                logoGray: '#373A3C'
            },
            fontFamily: {
                serif: ['"Playfair Display"', 'Georgia', 'serif'],
                sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
                script: ['"Dancing Script"', 'cursive']
            },
            boxShadow: {
                soft: '0 10px 30px -10px rgba(17, 24, 39, 0.08)',
                crimson: '0 10px 25px -5px rgba(201, 37, 25, 0.30)'
            }
        }
    }
};
