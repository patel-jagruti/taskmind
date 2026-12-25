FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm run setup
ENV NODE_ENV=production
USER node
EXPOSE 3001
CMD ["node", "server/src/index.js"]
