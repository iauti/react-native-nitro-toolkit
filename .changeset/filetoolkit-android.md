---
'react-native-nitro-filetoolkit': patch
---

Fix two Android bugs: minified release builds did not start the module, and `create-new` writes and `importFile` with `collision: 'fail'` always failed.
