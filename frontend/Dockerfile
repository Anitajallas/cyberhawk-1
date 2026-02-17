# Frontend Dockerfile
# This file tells Docker how to build the React Frontend environment.

# 1. Start with the Node.js image (version 18 on Alpine Linux)
FROM node:18-alpine

# 2. Set the working directory inside the container to /app
WORKDIR /app

# 3. Copy the package.json configuration files first
# We do this separately to take advantage of Docker caching (faster builds)
COPY package*.json ./

# 4. Install the Node.js dependencies
RUN npm install

# 5. Copy the rest of the frontend code into the container
COPY . .

# 6. Expose port 3000 (standard for React/Vite development)
EXPOSE 3000

# 7. Start the development server
CMD ["npm", "run", "dev", "--", "--host"]
