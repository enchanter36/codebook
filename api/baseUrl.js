const configuredBaseUrl = process.env.VUE_APP_API_BASE_URL

let systemConfig = {
	devBaseUrl: '',
	uploadUrl: '',
	socketUrl: '',
	SDKAppID: 0,
	iosBusinessID: '',
	tail: '',
	redirect:''
}

// 微信开发工具可使用 localhost；真机调试请通过环境变量或此处改为电脑局域网地址。
systemConfig.devBaseUrl = (configuredBaseUrl || 'http://localhost:8888').replace(/\/+$/, '')

export function resolveAssetUrl(url) {
	if (!url) return '/static/logo.png'
	if (/^https?:\/\//.test(url)) return url
	if (url.startsWith('/uploads/')) return systemConfig.devBaseUrl + url
	if (url.startsWith('/static/') || url.startsWith('/pagesSub/')) return url
	return '/static/logo.png'
}
export const socketUrl = systemConfig.socketUrl;
export const uploadUrl = systemConfig.uploadUrl;
export const devBaseUrl = systemConfig.devBaseUrl;
export default systemConfig;
