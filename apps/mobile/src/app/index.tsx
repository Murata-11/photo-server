import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { loadPreview, localReadClient, type Preview } from '../read-preview';

const client = localReadClient(
  __DEV__ ? process.env.EXPO_PUBLIC_HIYORI_READ_ORIGIN : undefined,
  (url, init) => fetch(url, { ...init, redirect: 'error' }),
);
const copy = {
  unconfigured: '接続先は未設定です',
  loading: '読み込み中…',
  empty: '写真はまだありません',
  failed: '接続できませんでした',
  ready: '読み取り成功',
};

export default function ReadPreview() {
  const [view, setView] = useState<Preview | null>(
    client ? null : { status: 'unconfigured' },
  );
  const [imageFailed, setImageFailed] = useState(false);
  async function refresh() {
    if (!client) return;
    setImageFailed(false);
    setView({ status: 'loading' });
    setView(await loadPreview(client));
  }
  return (
    <ScrollView contentContainerStyle={styles.contents} style={styles.screen}>
      <Text style={styles.tag}>ひより・開発用</Text>
      <Text style={styles.title}>写真の読み取り</Text>
      <Text style={styles.body}>ローカル検証専用 / 合成写真のみ</Text>
      <Pressable
        accessibilityRole="button"
        onPress={refresh}
        disabled={!client || view?.status === 'loading'}
        style={[styles.button, !client && styles.disabledButton]}
      >
        <Text style={styles.buttonText}>写真を取得</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.status}>
          {view ? copy[view.status] : 'まだ取得していません'}
        </Text>
        {view?.status === 'loading' && <ActivityIndicator color="#0f766e" />}
        {view?.status === 'failed' && (
          <Text style={styles.body}>接続を確認して再取得してください。</Text>
        )}
        {view?.status === 'ready' && (
          <>
            <Text style={styles.body}>写真 {view.count} 件</Text>
            {imageFailed ? (
              <Text style={styles.body}>画像を表示できませんでした。</Text>
            ) : (
              <Image
                accessibilityLabel={view.name}
                source={{ uri: view.thumbnailUrl }}
                style={styles.photo}
                resizeMode="contain"
                onError={() => setImageFailed(true)}
              />
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  screen: { backgroundColor: '#f6f8fa' },
  contents: { minHeight: '100%', padding: 22, paddingTop: 76, gap: 12 },
  tag: { color: '#0f766e', fontSize: 14, fontWeight: '700' },
  title: { color: '#122031', fontSize: 31, fontWeight: '700' },
  body: { color: '#42566a', fontSize: 15 },
  button: {
    backgroundColor: '#0f766e',
    padding: 15,
    alignItems: 'center',
    borderRadius: 15,
  },
  disabledButton: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 17, gap: 9 },
  status: { color: '#182735', fontSize: 19, fontWeight: '700' },
  photo: {
    width: '100%',
    height: 224,
    borderRadius: 12,
    backgroundColor: '#eff4f7',
  },
});
