export default {
  build: {
    sourcemap: true,
  },
  server: {
    proxy: {
      '/geoserver': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/geoserver/, '')
      }
    }
  }
}