<script>
	export default {
		onLaunch: function() {
      // #ifndef H5
      const fontUrl = process.env.VUE_APP_FONT_URL
      if (fontUrl && fontUrl.startsWith('https://')) {
        uni.loadFontFace({
          family: 'MyCustomFont',
          source: 'url("' + fontUrl + '")',
          global: true
        })
      }
      // #endif
		},
	}
</script>

<style lang="scss">
  /* #ifdef H5 */
  @font-face {
    font-family: 'MyCustomFont';
    src: url('/static/font/fontStyle.ttf') format('truetype');
    font-display: swap;
  }
  /* #endif */
  @import "style/app.scss";
	/*每个页面公共css */
</style>
