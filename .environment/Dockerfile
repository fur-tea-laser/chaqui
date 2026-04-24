FROM codercom/code-server:latest

USER root

# 1. Consolidate apt-get commands
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y \
    curl unzip gpg postgresql postgresql-client postgresql-contrib && \
    rm -rf /var/lib/apt/lists/*

ENV HOME="/home/coder"
ENV DENO_INSTALL="$HOME/.deno"

# 2. Setup Deno
RUN curl -fsSL https://deno.land/install.sh | sh && \
    chown -R coder:coder $HOME/.deno

# 3. Setup Node.js (v20)
RUN mkdir -p /etc/apt/keyrings && \
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg && \
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list && \
    apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

# 4. Install Gemini CLI
RUN npm install -g @google/gemini-cli && \
    rm -rf /home/coder/.cache

ENV PGHOST="127.0.0.1"
ENV PGUSER="postgres"

# 5. Define code-server's native startup directory explicitly
ENV ENTRYPOINTD="${HOME}/entrypoint.d"
RUN mkdir -p "${ENTRYPOINTD}"

# 6. Copy the external bash script directly into the container!
COPY ./.environment/scripts/__startPostgres.sh "${ENTRYPOINTD}/__startPostgres.sh"

# 7. Make the script executable and ensure proper ownership
RUN chmod +x "${ENTRYPOINTD}/__startPostgres.sh" && \
    chown -R coder:coder "${ENTRYPOINTD}"

# 8. Setup standard PATH for user
RUN echo 'export PATH="$DENO_INSTALL/bin:$(find /usr/lib/postgresql -maxdepth 2 -name bin -type d | sort -V | tail -n 1):$PATH"' >> $HOME/.bashrc

USER coder