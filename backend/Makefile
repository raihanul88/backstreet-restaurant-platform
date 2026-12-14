.PHONY: run build test vet tidy clean docker

run:            ## start the API with live config from .env
	go run ./cmd/api

build:          ## build a static binary into bin/
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/api ./cmd/api

test:
	go test ./...

vet:
	go vet ./...

tidy:
	go mod tidy

clean:
	rm -rf bin

docker:
	docker build -t backstreet-api .
