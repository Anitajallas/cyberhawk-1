import { jwtDecode } from 'jwt-decode';

export const getUser = () => {
    const token = localStorage.getItem('cyberhawk_token');
    if (!token) return null;
    try {
        const decoded = jwtDecode(token);
        // Normalize role
        const role = (decoded.role || 'ANALYST').toUpperCase();
        return {
            ...decoded,
            role
        };
    } catch (e) {
        return null;
    }
};

export const isAdmin = () => {
    const user = getUser();
    return user?.role === 'ADMIN';
};

export const isSenior = () => {
    const user = getUser();
    return ['ADMIN', 'SENIOR_ANALYST'].includes(user?.role);
};

export const getRole = () => {
    return getUser()?.role || 'ANALYST';
};
