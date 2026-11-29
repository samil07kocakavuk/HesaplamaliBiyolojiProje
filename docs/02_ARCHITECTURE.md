# Sistem Mimarisi ve Tasarım

## Sistem Mimarisi

```mermaid
graph LR
    Client[Tarayıcı / İstemci] --> API[Backend API]
    API --> DB[(Veritabanı)]
```

## Veritabanı Şeması (ERD)

```mermaid
erDiagram
    USERS ||--o{ ITEMS : creates
```

## API Özeti

- `GET /health` - Sistem durumu kontrolü
- (Diğer temel uç noktalarınızı listeleyin)

## Mimari Kararlar (ADR)

### ADR-01: Karar Başlığı

- **Bağlam:** ...
- **Karar:** ...
- **Gerekçe:** ...

### ADR-02: Karar Başlığı

- **Bağlam:** ...
- **Karar:** ...
- **Gerekçe:** ...
