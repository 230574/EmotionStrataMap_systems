export default function BrandPanel() {
  return (
    <aside className="brand-panel" aria-label="アプリ紹介">
      <div className="brand-symbol" aria-hidden="true">
        <span className="strata-line strata-line-1" />
        <span className="strata-line strata-line-2" />
        <span className="strata-line strata-line-3" />
        <span className="strata-line strata-line-4" />
        <span className="strata-line strata-line-5" />
      </div>

      <div className="brand-copy">
        <h1>場所・時間・感情を<br />重ねて、まちの空気を見る</h1>
        <p className="brand-description">
          訪れた場所で感じた気持ちを投稿し、地図上の「地層」として<br />共有できるWebアプリケーションです。
        </p>
      </div>
    </aside>
  )
}
