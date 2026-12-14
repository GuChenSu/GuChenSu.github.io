/**
 * config.js —— 站点配置
 *
 * 这个文件由 setup.html 生成，请不要手写 kem / vault / kdf 三个字段。
 * 里面全部是「可以公开」的东西：
 *   - kem.publicKey  公钥：只能用来加密，不能解密
 *   - vault          ML-KEM 私钥被密码派生密钥包裹后的密文
 *   - kdf.salt       PBKDF2 的盐
 *
 * 关于 token：
 *   默认（本机账号）这个文件里没有任何令牌，编辑用的 token 只在你自己的浏览器里。
 *   若你选了「密码登录」，会多一段 auth: { mode:'config', kdf, token }，
 *   其中 token 是 scrypt(你的密码) 加密后的密文 —— 可以公开，但安全强度完全取决于密码。
 *   无论哪种模式，都不要在这里写明文 token。
 */
window.SITE = {
  "version": 1,
  "site": {
    "title": "我的个人博客"
  },
  "indexGistId": "7718cfdc001281a65944df0c7330d1b4",
  "kdf": {
    "name": "PBKDF2-SHA256",
    "iterations": 600000,
    "salt": "aao8C2KXo7HPw8R0opauxA=="
  },
  "vault": {
    "alg": "ML-KEM-768",
    "iv": "m1nBF+CpLGqgN7dq",
    "ct": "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"
  },
  "kem": {
    "publicKey": "SNMoyzy2H2FFZeOnPrWdwctfbTs6yMpE8HSLTiSjXze2/nYn2hSJ4EonxqKsn1dv9zyU+UA/1WW8NHi79ESmaBWsQYmmSGKSeqgpG5MiVDoikQSb9bun6dmQCuyXdCuzNIGOHZRjF5CPW/W4A3udsfmtxnez3kZO4/iABaxDEFeOVXXEjNxmRYw8pRYt62CAsoQQVwsnN8k67fWDGvkUtdWbmqa8UtEoM6iFtDmDs6EIZ2iOtnaTovhbebG2EZBEuPQTDIeGQVaVEod1wrswi7wHhxQC47FeZvkU3TcdEnRX+QcnaviaPshZyuXE2iN5D6ACVSmBf1gIbnULF3OH4qOZChJE5fk2RtQC4bMF2dl3q8ynvWIJVUxk6Th2qVE9mIe8T3l96UNLSFtE6rilPaahRfkQVhWVSpCLFPANr+F+0ITEL7V5uiVggNW9XofG7hGJDPq45QS9j3lmlQK5m6pgUZc9OTwsi/OM2cZaotGiYWm//7RtPOUOK/EkqeaVmHTA44xiVUMGM3J4RdiFLhe+TEI/H5VG0zacwSCHL/yWC/QruIhY2dm935tN6IAT6ue0cbpPvHlXkPSocABsURhTG1DB56h6tRpmTTRbOImPbVfGRxNGw8Gk13PO9byyJszLoCKeiTYBSRMnV5G7S7RUIDUN3/KXffEaJngFvORTE4VPnjN9PySaGNEkQ9i/d3Ra2VNkiFdG3eYtziV0mCZLdUA7/+kSR0HO8aDJ0OuLLWBV9AGXtFGM1uZ3MYbFNcWGHlIidtFCC4iL/ih0KANRs8gLMNvHbjpS9RM+HOlPVygeUppdGrKyvfCbC6qNQxxXbNkSMrYvqgZZogEMEFGQq8ty+USdSNaVRCiIZ5U0jAYOULUx4ZuxnCnA7qGe63Oy4wp5uqAnDLi+69SOoxcWllm1QPkYQ6YlFXp/1XJEBuNzsimO3cwrcnpB3eopn+aoDOWZHMsP27k+gyxv71mqz1Q9Nsoqk2N3GLtP78lq2pWG+kyI3oBec/yUlrNfQQw9rkoyVIQOUwBKOGuYGHAAgrWd7UyDKpRDWqelAJi7F8gp/oaLR6x0EcpTavZ+0lnLtFIwGUbKq0oJedZWYJqOo0o4CtgJQtO4n0O3vuJfOpEXzIhdP0jJdDORJewnjcI8gvQ5RTKc9hkXMIIAm/aWVqssFGNfTsowYjeEyHdcsvc789bPjtCs/BJsWygQ4AanCHmBriQeJzMVxmR18Ix830uYg0V2VuCeA+ARxEZMbNcmGqg+8Zd9uFQPBNfL2KBNftSAObAWn7dh/JE7oiq30IKNe4cLnatMd6Y0O/lXjhAbHuSMugW8bdQHwaC9Slm4vwRrNXpu/7kOV4O8BliMKYpgHQS0ElXP0WW7AGrPDtaWwnR0BdBcMCjI29Ah03ifbTXN79WPrNhLJ2V+KWmV8rLIbFIEOmxhR4JpwOKmOJx/iTBF/vp+C6J6TxBLv0XL+7e0chcjwXqp9yMBYtk5ktUdG2pRjREP4bIh/ZIYxRYE1eUY1ymS4EW/K+QWPajBzIuMB3XyZdbWn8zWtSrlcaLHVSEqUfNgSYbWneU="
  },
  "auth": {
    "mode": "config",
    "user": "admin",
    "kdf": {
      "name": "scrypt",
      "N": 65536,
      "r": 8,
      "p": 1,
      "salt": "SSe2FFA0rt3b80qcYH5LrA=="
    },
    "token": {
      "iv": "0ilUlt2UmkDv4mM9",
      "ct": "Mt2IuIfB4fQ2GOs6WruFhiln53JozehtuDO4tLu0xQO8D0C5sx+omJHUeHHhiR7NCO57mdCY1WF/BotMlFL1MkJYnp2QX9/0jwtAQvvXKyKxBoRSslJ05MUFXk5yvWCRQP6jxP8MBsNSsiBkvA=="
    }
  }
};

