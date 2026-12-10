// Metro, görüntü dosyasını içe aktarınca bir kaynak numarası döner; Image bunu `source` olarak alır.
declare module '*.png' {
  const source: import('react-native').ImageSourcePropType;
  export default source;
}
