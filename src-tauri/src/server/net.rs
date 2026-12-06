use crate::error::AppError;
use std::net::{IpAddr, SocketAddr};
use tokio::net::TcpListener;

pub const PORT_MIN: u16 = 8080;
pub const PORT_MAX: u16 = 8100;

/// Слушаем 0.0.0.0 — сервер доступен устройствам локальной сети (Б2 §3.2).
pub async fn bind_listener() -> Result<(TcpListener, u16), AppError> {
    for port in PORT_MIN..=PORT_MAX {
        let addr = SocketAddr::from(([0, 0, 0, 0], port));
        match TcpListener::bind(addr).await {
            Ok(listener) => return Ok((listener, port)),
            Err(e) => tracing::debug!(port, error = %e, "Порт занят, пробуем следующий"),
        }
    }
    Err(AppError::NoFreePort)
}

/// Все не-петлевые IPv4-адреса машины (Б2 §3.3). Приватные — первыми.
pub fn local_ipv4s() -> Vec<String> {
    let mut private = Vec::new();
    let mut other = Vec::new();
    match local_ip_address::list_afinet_netifas() {
        Ok(interfaces) => {
            for (_name, ip) in interfaces {
                if let IpAddr::V4(v4) = ip {
                    if v4.is_loopback() || v4.is_link_local() || v4.is_unspecified() {
                        continue;
                    }
                    let text = v4.to_string();
                    let bucket = if v4.is_private() {
                        &mut private
                    } else {
                        &mut other
                    };
                    if !bucket.contains(&text) {
                        bucket.push(text);
                    }
                }
            }
        }
        Err(e) => tracing::warn!(error = %e, "Не удалось перечислить сетевые интерфейсы"),
    }
    private.extend(other);
    private
}

#[cfg(test)]
mod tests {
    #[test]
    fn local_ips_have_no_loopback() {
        let ips = super::local_ipv4s();
        assert!(!ips.iter().any(|ip| ip.starts_with("127.")));
    }
}
