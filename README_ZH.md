# signa-ota-worker

<p align="left">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="./README_AR.md">العربية</a>
</p>

<p align="left">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/TypeScript-Zero%20Deps-3178C6?style=flat-square" alt="TypeScript Zero Dependencies">
  <img src="https://img.shields.io/badge/License-MIT-5C6AC4?style=flat-square" alt="License MIT">
</p>

轻量无状态、零依赖的 **MIT 开源** Cloudflare Worker，用于 iOS `itms-services://` 本机回环 OTA 安装清单生成 —— 面向 [Signa](https://github.com/zwsn/Signa) 构建、也可供任意本机 iOS 签名工具复用的开源 **`backloop.dev` 替代方案**。

在 Cloudflare Workers 免费额度（每天 10 万次请求）下即可稳定运行，无需 R2 存储桶、KV 或任何密钥配置。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zwsn/signa-ota-worker)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/architecture-dark.svg">
    <img src=".github/assets/architecture-light.svg" alt="基于无状态 Cloudflare Worker 的 iOS 本机回环 OTA manifest.plist 架构图" width="100%">
  </picture>
</p>

## 工作原理

- 通过 Cloudflare 自动续签的 HTTPS 仅返回一个约 1 KB 的 Apple OTA `manifest.plist`。
- `software-package` 严格指向 iPhone 本机回环 HTTP 服务（`http://127.0.0.1:<port>/app.ipa`、`http://localhost:<port>/app.ipa` 或 `http://[::1]:<port>/app.ipa`，端口 `1024–65535`）。
- `.ipa` 安装包全程不离开手机：零 R2 存储、零上传带宽、零共享 TLS 私钥、零过期风险。
- 可选参数 `iconUrl`（最多 1024 个字符）同时用于 `display-image` 和 `full-size-image`。可使用 HTTPS 或本机回环 HTTP，例如 `http://127.0.0.1:8787/session/icon.png`。Worker 只将地址写入清单，不拉取图标。
- HTTP 图标地址的主机仅限 `127.0.0.1`、`localhost` 或 `[::1]`，必须显式指定 `1024–65535` 范围内的端口，路径须以 `/` 开头。拒绝非回环 HTTP、缺失端口、特权端口、URL 片段（fragment）及控制字符（含 XML 1.0 非法控制符）。HTTPS 和 HTTP 图标地址均不得内嵌凭据。

## 接口列表

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` / `HEAD` | `/` | 服务元信息与可用端点列表 |
| `GET` / `HEAD` | `/health` | 健康检查（`ok`、`service`、`mode`、`version`） |
| `GET` / `HEAD` | `/manifest.plist` | 根据 `url`、`bundleId`、`title`、可选的 `version` 和 `iconUrl`（HTTPS 或本机回环 HTTP）生成 XML `manifest.plist` |

## 本地测试

```sh
bun test
```

## 自托管部署

直接点击上方 **Deploy to Cloudflare** 按钮，或在仓库根目录执行 Wrangler 部署（按需修改 `wrangler.toml` 中的 `name`）：

```sh
npx wrangler deploy
```

部署完成后验证健康检查接口：

```sh
curl https://<your-worker>.workers.dev/health
# {"ok":true,"service":"signa-ota-worker","mode":"manifest-only","version":"0.1.0"}
```

然后在 **Signa → 设置 → 安装服务** 填入你的 Worker HTTPS 地址即可。需要图文分步说明（含免费额度与网页端部署）可查看 [Cloudflare Worker 自部署图文教程](https://udidsign.com/guides/signa-self-host-cloudflare-worker)。

## 相关资源

- iOS 主客户端（GPL-3.0）：[zwsn/Signa](https://github.com/zwsn/Signa)
- 自部署教程：[Cloudflare Worker 自部署图文教程](https://udidsign.com/guides/signa-self-host-cloudflare-worker)
- 完整上手指南：[Signa 完整上手指南](https://udidsign.com/guides/signa-ios-open-source-ipa-signer-guide)

## 开源协议

[MIT](./LICENSE)
