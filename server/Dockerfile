# Production image for the Express API
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# Install only production dependencies; this layer is cached until package*.json changes
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

# Run as the non-root "node" user that ships with the image
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
