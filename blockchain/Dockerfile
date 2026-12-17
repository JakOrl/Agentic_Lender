# ==================================================================
# AL Ledger image
# Node 20 with the Hardhat project installed. The contract is compiled
# at build time, so the Solidity compiler is downloaded once into the
# image instead of on every start
# ==================================================================

FROM node:20-slim

WORKDIR /ledger

COPY package.json package-lock.json ./
RUN npm ci

COPY hardhat.config.js ./
COPY contracts ./contracts
COPY scripts ./scripts
RUN sed -i 's/\r$//' scripts/start-ledger.sh && npx hardhat compile

EXPOSE 8545

CMD ["sh", "scripts/start-ledger.sh"]
