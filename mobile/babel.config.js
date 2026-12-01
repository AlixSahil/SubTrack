module.exports = function (api) {
  const isTest = api.env('test');
  api.cache.using(() => (isTest ? 'test' : 'app'));

  return {
    presets: [
      ['babel-preset-expo', isTest ? {} : { jsxImportSource: 'nativewind' }],
      ...(isTest ? [] : ['nativewind/babel']),
    ],
  };
};
