/**
 * Utility functions for investigation logic
 */

export const extractAndClassify = (input) => {
    if (!input) return { type: 'unknown', value: '' };

    // 1. Email Extraction
    const emailMatch = input.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) return { type: 'email', value: emailMatch[0] };

    // 2. Phone Extraction (Comprehensive NG Support)
    // Matches: 080..., 23480..., +23480...
    const phoneMatch = input.match(/(?:^|\s)((?:0|\+?234)(?:70|71|80|81|90|91)\d{8})(?:\b|\D|$)/);
    if (phoneMatch) {
        let cleanPhone = phoneMatch[1];
        // Normalize to 080 format
        if (cleanPhone.startsWith('234')) cleanPhone = '0' + cleanPhone.substring(3);
        if (cleanPhone.startsWith('+234')) cleanPhone = '0' + cleanPhone.substring(4);
        return { type: 'phone', value: cleanPhone };
    }

    // 3. 11 Digit Extraction (NIN or BVN)
    // Some context suggests prioritization of NUBAN (10 digits) over NIN (11 digits), 
    // but strict 11 digits is usually NIN or BVN. NUBAN is strictly 10.
    const elevenDigitMatch = input.match(/(?:^|\s)(\d{11})(?:\s|$|\D)/);
    if (elevenDigitMatch) return { type: 'nin', value: elevenDigitMatch[1] }; // Default to NIN for 11 digits

    // 4. 10 Digit Extraction (NUBAN)
    const tenDigitMatch = input.match(/(?:^|\s)(\d{10})(?:\s|$|\D)/);
    if (tenDigitMatch) return { type: 'nuban', value: tenDigitMatch[1] };

    // 5. IP Address (Simple IPv4)
    const ipMatch = input.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
    if (ipMatch) return { type: 'ip', value: ipMatch[0] };

    // 6. Generic/Social/Name
    // If it looks like a name (words with spaces), default to 'social' or just 'name'
    // For now, let's treat everything else as 'social' search
    return { type: 'social', value: input.trim() };
};
