import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';

/**
 * 画面が表示されるたびに端末内DBから読み込み直す。
 * 読み込みに失敗しても落ちずに error を返す。
 * loader はモジュール直下の関数か useCallback で安定させたものを渡すこと。
 */
export function useDbQuery<T>(loader: (db: SQLiteDatabase) => Promise<T>, initial: T) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    try {
      setData(await loader(db));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoaded(true);
    }
  }, [db, loader]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, error, loaded, reload, db };
}
