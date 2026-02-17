import axios from 'axios';

const setupAxiosInterceptors = (navigate) => {
    axios.interceptors.response.use(
        (response) => response,
        (error) => {
            if (error.response && error.response.status === 401) {
                // Token expired or invalid
                localStorage.removeItem('cyberhawk_token');
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
            }
            return Promise.reject(error);
        }
    );
};

export default setupAxiosInterceptors;
