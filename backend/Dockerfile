# ---- build ----
FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

# ---- run ----
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=build /out/api /app/api
ENV APP_ENV=production PORT=8080 DB_DSN=/app/data/backstreet.db UPLOAD_DIR=/app/data/uploads
VOLUME ["/app/data"]
EXPOSE 8080
ENTRYPOINT ["/app/api"]
