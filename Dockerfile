FROM node:22-alpine
WORKDIR /app
COPY autonomous ./autonomous
COPY autonomous/server.js ./server.js
EXPOSE 10000
CMD ["node", "server.js"]
