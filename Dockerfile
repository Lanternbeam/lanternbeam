FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY src ./src
COPY public ./public
RUN mkdir /data && chown node:node /data
USER node
ENV DATA=/data PORT=8080 NODE_ENV=production
VOLUME /data
EXPOSE 8080
CMD ["node", "--disable-warning=ExperimentalWarning", "server.mjs"]
