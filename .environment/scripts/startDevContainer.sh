#/bin/sh

docker run -it --rm -p 127.0.0.1:8081:8080 -p 127.0.0.1:8001:8000 \
  -v "$HOME/.coder-local:/home/coder/.local" \
  -v "$HOME/.coder-config:/home/coder/.config" \
  -v "$PWD:/home/coder/project" \
  -u "$(id -u):$(id -g)" \
  -e "DOCKER_USER=$USER" \
  caqui-container
