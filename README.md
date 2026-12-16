# Stampbook

手机网页版数字护照：参加者出示动态码，店员扫码盖章，主办方在后台管理。独立项目，与 Tourism Challenge 无隶属关系。

## 目录

- `docs/`：整个前端，静态文件，不需要编译
- `supabase/migrations/`：数据库结构、权限规则和 30 个起始地点
- `tests/`：数据库规则测试和浏览器测试

## 上线步骤

1. 在 Supabase 新建一个项目，不要和其他应用共用。
2. 在 SQL Editor 里依次运行 `001_schema.sql` 和 `002_seed.sql`，各运行一次。
3. 打开 `docs/config.js`，填入项目地址和 publishable key。不要填 secret 或 service_role key。
4. 把 `docs/` 里的文件放到任意支持 HTTPS 的静态网站。没有 HTTPS，摄像头不能用。
5. 在 Supabase 的 Authentication > URL Configuration 里，把 Site URL 和 Redirect URL 设为网站地址。
6. 在 Authentication 里设置自己的 SMTP 发信服务。Supabase 自带的发信只适合少量测试。
7. 在网站上注册你的账号，然后在 SQL Editor 运行：
   `select private.make_admin('你的邮箱');`

更新前端时，把 `docs/sw.js` 第一行的 `stampbook-1` 改成新编号。

## 第一次试用

需要至少两个账号，因为店员不能给自己盖章。

1. 管理员在“管理 > 雇主”添加一个雇主，得到雇主代码。
2. 第二个账号用雇主代码加入，管理员在“参加者”里通过。
3. 第二个账号打开“我的码”，管理员打开“扫码”，扫码并盖章。

## 正式使用前必须做

- 与每个地点核对盖章要求、时间和坐标。现在的内容改写自 2026 年的公开资料，坐标是估计值。
- 把“Test season”改成正式日期。
- 取得主办方授权，并请专业人士审核隐私说明。
- OpenStreetMap 的公共地图服务只适合小流量。人数多时，换成付费地图服务，并同步修改 `index.html` 里的安全策略。
- 做一次大规模并发测试。

## 测试

只能对一次性的空数据库运行，不要连正式数据库。命令写在两个测试文件的开头。
