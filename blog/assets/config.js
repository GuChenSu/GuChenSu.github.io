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
  "indexGistId": "b57931a41444ed6da98a052ac1c61e11",
  "kdf": {
    "name": "PBKDF2-SHA256",
    "iterations": 600000,
    "salt": "IaPfjUEwBuxykDbDi1Yjvg=="
  },
  "vault": {
    "alg": "ML-KEM-768",
    "iv": "NalpHG18NB/lsCPF",
    "ct": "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"
  },
  "kem": {
    "publicKey": "mIVHfjsjDFRbINR3BRkFTzyzz8VOmRp0wcldJDduVbvCdciqUBQSsVSYiTCjLiyPviwzSYI/BetdH0tz6ZBMWZwMqrYoT1wgcEoNcDCl0zQyDalL/mN37cIAtqbAeRjDcAV6IXMTBvyEkUY9sAyVzegEHulhrfEKrybIwncnIVRobVKrKjsDmiI1JoUuGoZhKNRrwVKL4DC/P/gY7el3bHQVwcAcigMn40RXcTaIqCu8spQJj2xHWHZvbrycpfU661i66UiQx2YUtfQ3f9NX5JC/Lqu0D1aYEALN+1rFBUEUXluVeWOH/ohaiKRGeoHA1qSfD+ENs8kCitqr2IElwphf5jitEoN59txV6tooC3xWeWSgUvdabexA3+KJ21M07cGH8TV82PldkylCcsUDCYiVSONuovylC3FDnzuAfLdW28wamXcQp5Jz9+YFO3tj8tJBnjbKNtErUoVp1yUYvXFXNsbHsYwtbxODl4m0ygo6BHay+JIsjOh7RKKGtet9C0UBi5SxxNwls6YYTkd3jSFuvtMDjXynpvKPjFgk3NZNYZECk9QY/8R2sAGgGZWycxQ8bwCjYGBnm4ah0Bgtzagah4cGqMOwxvI2knViGlzHKGaXkirJ3Yee8IWEjXpKKsrJAayF17mY9QKHX7ZitmHGmxOXtBrHeNC+XnTNV1GntasD8IlrMTYE4kJ44prL0iW53uHJUECUQWWQJjiODop2+IIWUEJ4kXYnPaKdeIss3lKa5RKoEEG22BVOEalwQ5cXbzcTb2mF9vBrSQB0PgMUBjAkHyu6KIOZyooMEutPF/XAG1Iq6AN3ZplkeYW7ehClDkTH7FwalWDO5fcqnvfA/xd4x3yI8RJZCvuLbtSAchycGKhavsyczsgRjrfH6GcoWnp/rAywVExrSbfGPWiZm4J81HusWieT0rVYTjdfARp/iBZma4wc6PelvXw7dmgH2AA8bmc13GUygKYf1ngPNmhWt3mgUdA71AU8SgxjMBY143CwMeQgf4qjymccTPa5kucR2yqM3rNzCsbCETqpSpqc1ZXJXDwEU5AjlsqWECODxUurSAAAfWkvubQd6yYqPEq/cFOSXAifeXo0a0ddxrwTwEy9LCNjTusCbviawauH+TPNxEscVlgGSBM2zjA8BbyNvvdU/COX9pd66FQ4JmYu9IA+7sTGZkuP1wh7xQBnn6SHxSrPdnIr5XWE0QmwVhWfEHwB5nfPddh9s/i6RTyJsQS5C8yNLLMOYXt00kjEgmVomDdgvVMLI7UBNDh5aUeKUscGDQw18Chn2yi2HdCah9GyEPSz6pQmo/a6ZRIAbKVUPvqE5wqKHjyCrsyTuCwSpwABOfCxwEzNEhy8RUESiwjA/yeOPfmis9J9iJYKkkaTkjt3qDl2yvQMR1dYW4Mc3iYS0SEEO3VvQwo5LCFRwxvCTbo6Vqg2Jgxs8cue+CSVMsU8M3ilG0GVXMkNlFIc7Byv4YmUY4clR2zKH2OeyQrEsfOEpDOskvVuS1cwc4g28cGQrMPAd4ScLBdR0yAjW0PBNmImjqVbi94fDEEAh514AKXX+zp1GYw="
  },
  "auth": {
    "mode": "config",
    "user": "admin",
    "kdf": {
      "name": "scrypt",
      "N": 65536,
      "r": 8,
      "p": 1,
      "salt": "zdlfQr9WHtWJthofr52ZIQ=="
    },
    "token": {
      "iv": "FMhXkU05fqrIkwV+",
      "ct": "XECDi/0JGGSYZ28nqzuFQ/8KsKCr5JynK9Raxyr//PHxttvyP4m9L5qAw8exnMfjAygjZ2ZEPkd2E0TmowbhKt6AJ2u7yzwWquGn7EEevJ6Iit/dkIBMVFFGSLVy3oKcVW3IryhSjMlGdIJ+fg=="
    }
  }
};


