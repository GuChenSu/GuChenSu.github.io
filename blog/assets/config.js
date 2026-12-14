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
    "title": "Blog"
  },
  "indexGistId": "eb6871356cf83593f54bf70fdf6b767c",
  "kdf": {
    "name": "PBKDF2-SHA256",
    "iterations": 600000,
    "salt": "aao8C2KXo7HPw8R0opauxA=="
  },
  "vault": {
    "alg": "ML-KEM-768",
    "iv": "rzW+7d9uUAH2WnZG",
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
      "salt": "4APK4GOm0cHi4Qe1JlmTcg=="
    },
    "token": {
      "iv": "M681WuW07SyMUEAF",
      "ct": "U5gc8s7wFymNn2V0x0pRA7EBAa1kN0XpSR1U4c5WOKnsQxIhu6bkxA3YOcg3Fe8KTJUwZDhEa1clnVZQxnx4VrUrN4M50G+LRqv9v4CVT1iyvWCTKzzZw+N/zK1q0VF5llMtE9sLvC4rg9+YJA=="
    }
  }
};

