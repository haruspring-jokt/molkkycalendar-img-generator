import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { LaIcon } from "line-awesome/react";
import { lasCamera } from "line-awesome/icons/las-camera";
import { lasCalendar } from "line-awesome/icons/las-calendar";
import { lasTrophy } from "line-awesome/icons/las-trophy";
import { lasFire } from "line-awesome/icons/las-fire";
import { lasComment } from "line-awesome/icons/las-comment";
import { lasExpand } from "line-awesome/icons/las-expand";
import { lasDownload } from "line-awesome/icons/las-download";
import { lasCopy } from "line-awesome/icons/las-copy";
import { lasPlus } from "line-awesome/icons/las-plus";
import { lasTrash } from "line-awesome/icons/las-trash";
import { lasTimes } from "line-awesome/icons/las-times";
import { lasImage } from "line-awesome/icons/las-image";
import { lasUndo } from "line-awesome/icons/las-undo";
import { lasBars } from "line-awesome/icons/las-bars";
import {
  INFO_WIDTH_DEFAULT,
  INFO_WIDTH_MAX,
  INFO_WIDTH_MIN,
  MATCH_INFO_WIDTH_DEFAULT,
  MATCH_INFO_WIDTH_MAX,
  PHOTO_HEIGHT_DEFAULT,
  PHOTO_HEIGHT_MAX,
  PHOTO_HEIGHT_MIN,
  downloadFilename,
  initialForm,
  newPlayer,
  parseFormData,
  newRank,
} from "./model";
import type { FormData, Player, Rank } from "./model";
import {
  backgroundNames,
  loadAssets,
  loadBackground,
  renderImage,
} from "./render";
import type { Assets, Crop } from "./render";
import logoUrl from "../asset/parts/jaja_logo.svg";

const STORAGE_KEY = "molkky-tulos-draft-v1";
const LOGO_MAX_BYTES = 1024 * 1024;

const RELATED_LINK_GROUPS = [
  {
    id: "calendar",
    title: "全国モルックカレンダー",
    links: [
      { label: "全国モルックカレンダー", href: "https://jajapatatas.com" },
      {
        label: "モルックオープン大会ヒストリー",
        href: "https://jajapatatas.com/points",
      },
      {
        label: "全国モルックカレンダーニュース",
        href: "https://blog.jajapatatas.com",
      },
      {
        label: "X @molkkycalendar",
        href: "https://x.com/molkkycalendar",
      },
      {
        label: "モルック画像ジェネレーター",
        href: "https://tulos.jajapatatas.com",
      },
    ],
  },
  {
    id: "channel",
    title: "堅守速攻モルックチャンネル",
    links: [
      {
        label: "YouTube @molkkyclanjajapatatas",
        href: "https://youtube.com/@molkkyclanjajapatatas",
      },
      {
        label: "X @mcjp_official",
        href: "https://x.com/mcjp_official",
      },
    ],
  },
  {
    id: "league",
    title: "モルック関東プライムリーグ",
    links: [
      {
        label: "モルック関東プライムリーグ",
        href: "https://molkkyprime.com",
      },
      {
        label: "X @molkkyprime",
        href: "https://x.com/molkkyprime",
      },
      {
        label: "SUZURI",
        href: "https://suzuri.jp/haruspring_jokt/",
      },
    ],
  },
];

function readDraft(): { form: FormData; message: string } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return { form: initialForm(), message: "" };
    const parsed: unknown = JSON.parse(saved);
    const form = parseFormData(parsed);
    if (form) return { form, message: "" };
    return {
      form: initialForm(),
      message:
        "保存された入力内容の形式を読み取れませんでした。新しい入力を表示しています。",
    };
  } catch {
    return {
      form: initialForm(),
      message:
        "保存された入力内容を読み込めませんでした。新しい入力を表示しています。",
    };
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <span className="control">{children}</span>
    </label>
  );
}

function RelatedLinks({
  className,
  idPrefix,
  onLinkClick,
}: {
  className: string;
  idPrefix: string;
  onLinkClick?: () => void;
}) {
  return (
    <nav className={className} aria-label="関連リンク">
      {RELATED_LINK_GROUPS.map((group) => {
        const headingId = `${idPrefix}-${group.id}`;
        return (
          <section
            className="footer-link-group"
            aria-labelledby={headingId}
            key={group.id}
          >
            <h2 id={headingId}>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={onLinkClick}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}

function pngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("PNG画像を生成できませんでした。")),
      "image/png",
    );
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "操作に失敗しました。";
}

function App() {
  const [draft] = useState(readDraft);
  const [form, setForm] = useState<FormData>(draft.form);
  const [message, setMessage] = useState(draft.message);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [background, setBackground] = useState<{
    name: string;
    image: HTMLImageElement;
  } | null>(null);
  const [backgroundError, setBackgroundError] = useState("");
  const [fontsReady, setFontsReady] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [logoLoading, setLogoLoading] = useState(false);
  const [crop, setCrop] = useState<Crop>({ x: 50, y: 50, zoom: 1 });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [linkMenuOpen, setLinkMenuOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoFileRef = useRef<HTMLInputElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuCloseButtonRef = useRef<HTMLButtonElement>(null);
  const linkDrawerRef = useRef<HTMLElement>(null);

  function closeLinkMenu() {
    setLinkMenuOpen(false);
    menuButtonRef.current?.focus();
  }

  useEffect(() => {
    if (!linkMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuCloseButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLinkMenu();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = linkDrawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [linkMenuOpen]);

  useEffect(() => {
    let active = true;
    const loadFonts = async () => {
      try {
        await Promise.all([
          document.fonts.load('700 32px "Chakra Petch"'),
          document.fonts.load('italic 700 32px "Chakra Petch"'),
          document.fonts.load('700 32px "Noto Sans JP"', "大会結果"),
          document.fonts.load('700 32px "Noto Serif JP"', "コメント"),
          document.fonts.load('400 32px "Noto Sans JP"', "大会結果"),
          document.fonts.load('500 32px "Noto Sans JP"', "大会結果"),
        ]);
        await document.fonts.ready;
      } catch {
        if (active)
          setMessage(
            "Webフォントを読み込めませんでした。代替フォントで表示します。",
          );
      } finally {
        if (active) setFontsReady(true);
      }
    };
    void loadFonts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setAssets(null);
    loadAssets(form.background)
      .then((loaded) => {
        if (active) setAssets(loaded);
      })
      .catch((error: unknown) => {
        if (active) setMessage(messageOf(error));
      });
    return () => {
      active = false;
    };
  }, [form.background]);

  useEffect(() => {
    let active = true;
    setBackground(null);
    setBackgroundError("");
    loadBackground(form.background)
      .then((image) => {
        if (active) setBackground({ name: form.background, image });
      })
      .catch((error: unknown) => {
        if (active) {
          const detail = messageOf(error);
          setBackgroundError(detail);
          setMessage(detail);
        }
      });
    return () => {
      active = false;
    };
  }, [form.background]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      setMessage(
        "入力内容をブラウザーに保存できませんでした。再読み込みすると内容が失われる可能性があります。",
      );
    }
  }, [form]);

  useEffect(() => {
    if (!file) {
      setPhoto(null);
      setPhotoLoading(false);
      return;
    }
    let active = true;
    setPhoto(null);
    setPhotoLoading(true);
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (active) {
        setPhoto(image);
        setPhotoLoading(false);
      }
    };
    image.onerror = () => {
      if (active) {
        setPhotoLoading(false);
        setMessage("写真を読み込めませんでした。別の画像を選択してください。");
      }
    };
    image.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!logoFile) {
      setLogo(null);
      setLogoLoading(false);
      return;
    }
    let active = true;
    setLogo(null);
    setLogoLoading(true);
    const url = URL.createObjectURL(logoFile);
    const image = new Image();
    image.onload = () => {
      if (active) {
        setLogo(image);
        setLogoLoading(false);
      }
    };
    image.onerror = () => {
      if (active) {
        setLogoLoading(false);
        setMessage("ロゴを読み込めませんでした。別の画像を選択してください。");
      }
    };
    image.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [logoFile]);

  useLayoutEffect(() => {
    if (
      !assets ||
      !background ||
      background.name !== form.background ||
      !fontsReady ||
      !canvasRef.current ||
      photoLoading ||
      logoLoading ||
      (file && !photo) ||
      (logoFile && !logo)
    )
      return;
    try {
      renderImage(
        canvasRef.current,
        assets,
        background.image,
        form,
        photo,
        crop,
        logo,
      );
      if (previewOpen && modalCanvasRef.current) {
        renderImage(
          modalCanvasRef.current,
          assets,
          background.image,
          form,
          photo,
          crop,
          logo,
        );
      }
    } catch (error) {
      setMessage(messageOf(error));
    }
  }, [
    assets,
    background,
    fontsReady,
    form,
    photo,
    crop,
    photoLoading,
    file,
    logoFile,
    logo,
    logoLoading,
    previewOpen,
  ]);

  function updateField(
    key: Exclude<keyof FormData, "ranks" | "infoWidth" | "matchInfoWidth" | "photoHeight" | "logoScale">,
    value: string,
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function resetPhotoAdjustments() {
    setCrop({ x: 50, y: 50, zoom: 1 });
    setForm((current) => ({
      ...current,
      photoHeight: PHOTO_HEIGHT_DEFAULT,
      logoScale: 100,
    }));
  }

  function resetAll() {
    if (!window.confirm("すべての入力内容がリセットします。よろしいですか？")) return;
    setForm(initialForm());
    setFile(null);
    setPhoto(null);
    setLogoFile(null);
    setLogo(null);
    setCrop({ x: 50, y: 50, zoom: 1 });
    setMessage("");
    if (fileRef.current) fileRef.current.value = "";
    if (logoFileRef.current) logoFileRef.current.value = "";
  }

  function resetInfoWidth() {
    setForm((current) => ({
      ...current,
      ...(current.mode === "match"
        ? { matchInfoWidth: MATCH_INFO_WIDTH_DEFAULT }
        : { infoWidth: INFO_WIDTH_DEFAULT }),
    }));
  }

  function updateRank(id: string, change: Partial<Rank>) {
    setForm((current) => ({
      ...current,
      ranks: current.ranks.map((rank) =>
        rank.id === id ? { ...rank, ...change } : rank,
      ),
    }));
  }

  function updatePlayer(id: string, change: Partial<Player>) {
    setForm((current) => ({
      ...current,
      players: current.players.map((player) =>
        player.id === id ? { ...player, ...change } : player,
      ),
    }));
  }

  function addPlayer() {
    setForm((current) => ({
      ...current,
      players: [...current.players, newPlayer()],
    }));
  }

  function removePlayer(id: string) {
    setForm((current) => ({
      ...current,
      players:
        current.players.length > 1
          ? current.players.filter((player) => player.id !== id)
          : current.players,
    }));
  }

  function addRank() {
    const used = new Set(
      form.ranks
        .filter((rank) => rank.customRank === null)
        .map((rank) => rank.rank),
    );
    const next = Array.from({ length: 16 }, (_, index) => index + 1).find(
      (rank) => !used.has(rank),
    );
    const rank = newRank(next ?? 1);
    if (next === undefined) {
      rank.customRank = "";
    }
    setForm((current) => ({ ...current, ranks: [...current.ranks, rank] }));
  }

  function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      setMessage("画像ファイルを選択してください。");
      event.target.value = "";
      return;
    }
    setMessage("");
    setCrop({ x: 50, y: 50, zoom: 1 });
    setFile(selected);
  }

  function changeLogo(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      setMessage("ロゴには画像ファイルを選択してください。");
      event.target.value = "";
      return;
    }
    if (selected.size > LOGO_MAX_BYTES) {
      setMessage("ロゴ画像は1MB以内にしてください。");
      event.target.value = "";
      return;
    }
    setMessage("");
    setLogo(null);
    setLogoLoading(true);
    setLogoFile(selected);
  }

  const ready = Boolean(
    assets &&
    background &&
    background.name === form.background &&
    fontsReady &&
    !photoLoading &&
    (!file || photo) &&
    !logoLoading &&
    (!logoFile || logo),
  );

  function openPreview() {
    if (!dialogRef.current || dialogRef.current.open) return;
    dialogRef.current.showModal();
    setPreviewOpen(true);
  }

  async function download() {
    if (!canvasRef.current || !ready) return;
    try {
      const filename = downloadFilename(form.title, new Date());
      const blob = await pngBlob(canvasRef.current);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("PNG画像をダウンロードしました。");
    } catch (error) {
      setMessage(messageOf(error));
    }
  }

  async function copy() {
    if (!canvasRef.current || !ready) return;
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
      setMessage(
        "このブラウザーでは画像のコピーに対応していません。PNGをダウンロードしてください。",
      );
      return;
    }
    try {
      const item = new ClipboardItem({
        "image/png": pngBlob(canvasRef.current),
      });
      await navigator.clipboard.write([item]);
      setMessage("画像をクリップボードにコピーしました。");
    } catch (error) {
      setMessage(
        `画像をコピーできませんでした。ブラウザーの権限を確認するか、PNGをダウンロードしてください。${error instanceof Error ? ` (${error.message})` : ""}`,
      );
    }
  }

  return (
    <div className={`app-shell${form.mode === "match" ? " is-match-mode" : ""}`}>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark">
              <img src={logoUrl} alt="" />
            </span>
            <div>
              <strong>Mölkky Tulos</strong>
              <small>
                モルック画像ジェネレーター
              </small>
            </div>
          </div>
          <div className="header-actions">
            <span className="tag is-light">BETA</span>
            <button
              ref={menuButtonRef}
              className="menu-toggle"
              type="button"
              aria-label="リンク集を開く"
              aria-expanded={linkMenuOpen}
              aria-controls="link-drawer"
              onClick={() => setLinkMenuOpen(true)}
            >
              <LaIcon icon={lasBars} />
            </button>
          </div>
        </div>
      </header>
      <button
        className={`link-drawer-backdrop${linkMenuOpen ? " is-open" : ""}`}
        type="button"
        aria-label="リンク集を閉じる"
        aria-hidden={!linkMenuOpen}
        inert={!linkMenuOpen}
        tabIndex={linkMenuOpen ? 0 : -1}
        onClick={closeLinkMenu}
      />
      <aside
        ref={linkDrawerRef}
        id="link-drawer"
        className={`link-drawer${linkMenuOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal={linkMenuOpen}
        aria-hidden={!linkMenuOpen}
        inert={!linkMenuOpen}
        aria-labelledby="link-drawer-title"
      >
        <div className="link-drawer-heading">
          <h2 id="link-drawer-title">Links</h2>
          <button
            ref={menuCloseButtonRef}
            className="menu-close"
            type="button"
            aria-label="リンク集を閉じる"
            onClick={closeLinkMenu}
          >
            <LaIcon icon={lasTimes} />
          </button>
        </div>
        <RelatedLinks
          className="footer-link-groups drawer-link-groups"
          idPrefix="drawer"
          onLinkClick={closeLinkMenu}
        />
      </aside>
      <main className="workspace">
        <div className="intro">
          <div>
            <h1 className="title is-3">モルックの記録を画像にしよう</h1>
            <small className="is-size-7">大会や勝負を1枚に // シェアできる画像を作成</small>
          </div>
          <span className="intro-note">
            入力内容はこのブラウザーに保存されます
          </span>
        </div>
        <div className="workspace-grid">
          <section className="preview-column" aria-label="プレビュー">
            <div className="preview-heading">
              <h2 className="title is-5">
                <LaIcon icon={lasImage} /> Preview｜{form.mode === "match" ? "試合画像" : "大会画像"}
              </h2>
              <button
                className="button is-light is-small preview-popup-button"
                type="button"
                onClick={openPreview}
                disabled={!ready}
              >
                <LaIcon icon={lasExpand} /> 拡大
              </button>
            </div>
            <div className="preview-frame">
              <div className="preview-canvas-wrap">
                <canvas
                  ref={canvasRef}
                  width={1080}
                  height={1350}
                  aria-label={`${form.mode === "match" ? "試合" : "大会結果"}画像のプレビュー`}
                />
              </div>
              <button
                className="floating-preview"
                type="button"
                onClick={openPreview}
                disabled={!ready}
                aria-label="画像プレビューを開く"
              >
                <LaIcon icon={lasExpand} />
                <span>プレビュー</span>
              </button>
              {(!assets ||
                !background ||
                background.name !== form.background ||
                !fontsReady ||
                photoLoading ||
                logoLoading) && (
                  <div className="loading-overlay">
                    {backgroundError || "画像を準備しています…"}
                  </div>
                )}
            </div>
            <p className="preview-hint">入力内容はプレビューに反映されます。</p>
            <div className="export-actions">
              <button
                className="button is-primary export-primary"
                type="button"
                onClick={() => void download()}
                disabled={!ready}
              >
                <LaIcon icon={lasDownload} /> ダウンロード
              </button>
              <button
                className="button is-light export-secondary"
                type="button"
                onClick={() => void copy()}
                disabled={!ready}
              >
                <LaIcon icon={lasCopy} /> 画像をコピー
              </button>
            </div>
            {message && (
              <div className="status-message" role="status">
                <span>{message}</span>
                <button
                  type="button"
                  className="delete is-small"
                  aria-label="メッセージを閉じる"
                  onClick={() => setMessage("")}
                />
              </div>
            )}
          </section>

          <div className="form-column">
            <section className="editor-card mode-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasImage} />
                </span>
                <h2 className="title is-5">Mode</h2>
                <button
                  className="button is-ghost is-small adjustment-reset has-text-danger"
                  type="button"
                  onClick={resetAll}
                >
                  すべてリセット
                </button>
              </div>
              <div className="field has-addons mode-buttons" role="group" aria-label="画像モード">
                <p className="control">
                  <button
                    className={`button mode-button${form.mode === "tournament" ? " is-primary" : ""}`}
                    type="button"
                    aria-pressed={form.mode === "tournament"}
                    onClick={() =>
                      setForm((current) => ({ ...current, mode: "tournament" }))
                    }
                  >
                    <span className="icon is-small"><LaIcon icon={lasTrophy} /></span>
                    <span>大会画像</span>
                  </button>
                </p>
                <p className="control">
                  <button
                    className={`button mode-button${form.mode === "match" ? " is-primary" : ""}`}
                    type="button"
                    aria-pressed={form.mode === "match"}
                    onClick={() =>
                      setForm((current) => ({ ...current, mode: "match" }))
                    }
                  >
                    <span className="icon is-small"><LaIcon icon={lasFire} /></span>
                    <span>試合画像</span>
                  </button>
                </p>
              </div>
            </section>

            <section className="editor-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasCamera} />
                </span>
                <h2 className="title is-5">Picture</h2>
                <button
                  className="button is-ghost is-small adjustment-reset"
                  type="button"
                  aria-label="写真の位置とロゴの大きさの調整をリセット"
                  onClick={resetPhotoAdjustments}
                >
                  <LaIcon icon={lasUndo} />
                  位置調整リセット
                </button>
              </div>
              <input
                ref={fileRef}
                id="photo"
                className="file-input-native"
                type="file"
                accept="image/*"
                onChange={changePhoto}
              />
              <div className="photo-actions">
                <label htmlFor="photo" className="button is-light">
                  <LaIcon icon={lasCamera} />{" "}
                  {file ? "写真を変更" : "写真を選択"}
                </label>
                <span className="file-name-text">
                  {file?.name ?? "未選択"}
                </span>
                {file && (
                  <button
                    className="button is-ghost is-small"
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                  >
                    <LaIcon icon={lasTrash} /> 削除
                  </button>
                )}
              </div>
              <Field label={`高さ ${form.photoHeight} px`}>
                <input
                  className="slider"
                  type="range"
                  min={PHOTO_HEIGHT_MIN}
                  max={PHOTO_HEIGHT_MAX}
                  step="0.5"
                  value={form.photoHeight}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      photoHeight: Number(event.target.value),
                    }))
                  }
                />
              </Field>
              {file && (
                <div className="crop-controls">
                  <Field label={`拡大 ${crop.zoom.toFixed(1)}倍`}>
                    <input
                      className="slider"
                      type="range"
                      min="1"
                      max="3"
                      step="0.1"
                      value={crop.zoom}
                      onChange={(event) =>
                        setCrop({ ...crop, zoom: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="左右の位置">
                    <input
                      className="slider"
                      type="range"
                      min="0"
                      max="100"
                      value={crop.x}
                      onChange={(event) =>
                        setCrop({ ...crop, x: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="上下の位置">
                    <input
                      className="slider"
                      type="range"
                      min="0"
                      max="100"
                      value={crop.y}
                      onChange={(event) =>
                        setCrop({ ...crop, y: Number(event.target.value) })
                      }
                    />
                  </Field>
                </div>
              )}
              <div className="logo-field">
                <span className="label">ロゴ 大会やチームの画像（1MB以内）</span>
                <input
                  ref={logoFileRef}
                  id="logo"
                  className="file-input-native"
                  type="file"
                  accept="image/*"
                  onChange={changeLogo}
                />
                <div className="photo-actions">
                  <label htmlFor="logo" className="button is-light">
                    <LaIcon icon={lasImage} /> {logoFile ? "ロゴを変更" : "ロゴを選択"}
                  </label>
                  <span className="file-name-text">
                    {logoFile?.name ?? "未選択"}
                  </span>
                  {logoFile && (
                    <button
                      className="button is-ghost is-small"
                      type="button"
                      onClick={() => {
                        setLogoFile(null);
                        if (logoFileRef.current) logoFileRef.current.value = "";
                      }}
                    >
                      <LaIcon icon={lasTrash} /> 削除
                    </button>
                  )}
                </div>
                {logoFile && (
                  <Field label={`ロゴの大きさ ${form.logoScale}%`}>
                    <input
                      className="slider"
                      type="range"
                      min="50"
                      max="200"
                      step="1"
                      value={form.logoScale}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          logoScale: Number(event.target.value),
                        }))
                      }
                    />
                  </Field>
                )}
              </div>
            </section>

            <section className="editor-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasImage} />
                </span>
                <h2 className="title is-5">Theme</h2>
              </div>
              <Field label="">
                <span className="select is-fullwidth">
                  <select
                    aria-label="背景画像"
                    value={form.background}
                    onChange={(e) => {
                      setMessage("");
                      updateField("background", e.target.value);
                    }}
                  >
                    {!backgroundNames.includes(form.background) && (
                      <option value={form.background} disabled>
                        {form.background}（見つかりません）
                      </option>
                    )}
                    {backgroundNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </span>
              </Field>
            </section>

            <section className="editor-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasCalendar} />
                </span>
                <h2 className="title is-5">大会 Info</h2>
                <button
                  className="button is-ghost is-small adjustment-reset"
                  type="button"
                  aria-label="大会情報の幅をリセット"
                  onClick={resetInfoWidth}
                >
                  <LaIcon icon={lasUndo} />
                  調整をリセット
                </button>
              </div>
              <Field label="幅">
                <input
                  className="slider"
                  type="range"
                  min={INFO_WIDTH_MIN}
                  max={form.mode === "match" ? MATCH_INFO_WIDTH_MAX : INFO_WIDTH_MAX}
                  step="1"
                  value={form.mode === "match" ? form.matchInfoWidth : form.infoWidth}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      ...(current.mode === "match"
                        ? { matchInfoWidth: Number(e.target.value) }
                        : { infoWidth: Number(e.target.value) }),
                    }))
                  }
                />
                <span className="width-hint">
                  {form.mode === "match" ? form.matchInfoWidth : form.infoWidth} px{form.mode === "tournament" ? "（残りは順位欄）" : ""}
                </span>
              </Field>
              <div className="fields-grid">
                <Field label="大会名">
                  <textarea
                    className="textarea"
                    rows={2}
                    value={form.title}
                    onChange={(e) => updateField("title", e.target.value)}
                    placeholder="大会名を入力"
                  />
                </Field>
                <Field label="ハッシュタグ・サブタイトル">
                  <input
                    className="input"
                    value={form.series}
                    onChange={(e) => updateField("series", e.target.value)}
                    placeholder=""
                  />
                </Field>
                <Field label="主催者・団体">
                  <textarea
                    className="textarea"
                    rows={2}
                    value={form.organizer}
                    onChange={(e) => updateField("organizer", e.target.value)}
                    placeholder="主催者・団体名"
                  />
                </Field>
                <Field label="開催日">
                  <input
                    className="input"
                    type="date"
                    value={form.date}
                    onChange={(e) => updateField("date", e.target.value)}
                  />
                </Field>
                <Field label="場所">
                  <textarea
                    className="textarea"
                    rows={2}
                    value={form.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="都道府県や会場名を入力"
                  />
                </Field>
                <Field label="種類">
                  <span className="select is-fullwidth">
                    <select
                      value={form.eventType}
                      onChange={(e) => updateField("eventType", e.target.value)}
                    >
                      <option value="個人戦">個人戦</option>
                      <option value="チーム戦">チーム戦</option>
                      <option value="団体戦">団体戦</option>
                      <option value="その他">その他</option>
                      <option value="">表示しない</option>
                    </select>
                  </span>
                </Field>
                <Field label="参加人数・チーム数">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    value={form.participants}
                    onChange={(e) =>
                      updateField("participants", e.target.value)
                    }
                    placeholder="例：32"
                  />
                </Field>
              </div>
            </section>

            {form.mode === "tournament" ? (
            <section className="editor-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasTrophy} />
                </span>
                <h2 className="title is-5">大会 Result</h2>
              </div>
              <p className="card-description">
                同順位の選手・チームは、名前を改行するか、順位を追加して入力できます。<br/>順位欄を1つだけにすると中央に表示されるので、自分の結果報告に利用できます。
              </p>
              <div className="rank-list">
                {form.ranks.map((rank) => (
                  <div className="rank-editor" key={rank.id}>
                    <div className="rank-top">
                      <label className="rank-select-label">
                        順位{" "}
                        <span className="select is-small">
                          <select
                            aria-label="順位"
                            value={
                              rank.customRank === null
                                ? String(rank.rank)
                                : "other"
                            }
                            onChange={(e) =>
                              updateRank(
                                rank.id,
                                e.target.value === "other"
                                  ? { customRank: "" }
                                  : {
                                    rank: Number(e.target.value),
                                    customRank: null,
                                  },
                              )
                            }
                          >
                            {Array.from({ length: 16 }, (_, index) => (
                              <option key={index + 1} value={index + 1}>
                                {index + 1}位
                              </option>
                            ))}
                            <option value="other">その他</option>
                          </select>
                        </span>
                      </label>
                      <button
                        className="button is-ghost is-small"
                        type="button"
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            ranks: current.ranks.filter(
                              (item) => item.id !== rank.id,
                            ),
                          }))
                        }
                      >
                        <LaIcon icon={lasTrash} /> 削除
                      </button>
                    </div>
                    {rank.customRank !== null && (
                      <Field label="順位">
                        <input
                          className="input"
                          type="text"
                          value={rank.customRank}
                          onChange={(e) =>
                            updateRank(rank.id, { customRank: e.target.value })
                          }
                          placeholder="例：17、ベスト32"
                        />
                      </Field>
                    )}
                    <label className="checkbox highlight-check">
                      <input
                        type="checkbox"
                        checked={rank.highlighted}
                        onChange={(e) =>
                          updateRank(rank.id, { highlighted: e.target.checked })
                        }
                      />{" "}
                      強調表示する
                    </label>
                    <Field label="選手・チーム名">
                      <textarea
                        className="textarea"
                        rows={2}
                        value={rank.names}
                        onChange={(e) =>
                          updateRank(rank.id, { names: e.target.value })
                        }
                        placeholder="名前を入力（同順位は改行）"
                      />
                    </Field>
                    <div className="rank-detail-grid">
                      <Field label="獲得ポイント（OP大会ヒストリー）">
                        <input
                          className="input"
                          value={rank.points}
                          onChange={(e) =>
                            updateRank(rank.id, {
                              points: e.target.value,
                              showPoints: Boolean(e.target.value.trim()),
                            })
                          }
                          placeholder="例：32"
                        />
                      </Field>
                      <label className="checkbox detail-check">
                        <input
                          type="checkbox"
                          aria-label="獲得ポイントを表示"
                          checked={rank.showPoints}
                          onChange={(e) =>
                            updateRank(rank.id, {
                              showPoints: e.target.checked,
                            })
                          }
                        />{" "}
                      </label>
                      <Field label="所属・チーム">
                        <input
                          className="input"
                          value={rank.affiliation}
                          onChange={(e) =>
                            updateRank(rank.id, {
                              affiliation: e.target.value,
                              showAffiliation: Boolean(e.target.value.trim()),
                            })
                          }
                        />
                      </Field>
                      <label className="checkbox detail-check">
                        <input
                          type="checkbox"
                          aria-label="所属を表示"
                          checked={rank.showAffiliation}
                          onChange={(e) =>
                            updateRank(rank.id, {
                              showAffiliation: e.target.checked,
                            })
                          }
                        />{" "}
                      </label>
                      <Field label="選手の情報">
                        <input
                          className="input"
                          value={rank.area}
                          onChange={(e) =>
                            updateRank(rank.id, {
                              area: e.target.value,
                              showArea: Boolean(e.target.value.trim()),
                            })
                          }
                        />
                      </Field>
                      <label className="checkbox detail-check">
                        <input
                          type="checkbox"
                          aria-label="選手に関するメモを表示"
                          checked={rank.showArea}
                          onChange={(e) =>
                            updateRank(rank.id, { showArea: e.target.checked })
                          }
                        />{" "}
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              <button
                className="button is-light add-rank"
                type="button"
                onClick={addRank}
              >
                <LaIcon icon={lasPlus} /> 順位を追加
              </button>
            </section>
            ) : (
              <>
                <section className="editor-card">
                  <div className="card-heading">
                    <span className="step-number">
                      <LaIcon icon={lasFire} />
                    </span>
                    <h2 className="title is-5">Game</h2>
                  </div>
                  <Field label="試合の種類">
                    <span className="select is-fullwidth">
                      <select
                        value={form.gameType}
                        onChange={(event) => updateField("gameType", event.target.value)}
                      >
                        <option value="決勝">決勝</option>
                        <option value="準決勝">準決勝</option>
                        <option value="準々決勝">準々決勝</option>
                        <option value="練習試合">練習試合</option>
                        <option value="その他">その他（自由入力）</option>
                        <option value="ベストX">ベストX</option>
                      </select>
                    </span>
                  </Field>
                  {form.gameType === "その他" && (
                    <>
                      <Field label="試合名">
                        <input
                          className="input"
                          value={form.gameTypeOther}
                          onChange={(event) => updateField("gameTypeOther", event.target.value)}
                          placeholder="例：順位決定戦"
                        />
                      </Field>
                      <Field label="サブタイトル">
                        <input
                          className="input"
                          value={form.gameTypeSubtitle}
                          onChange={(event) => updateField("gameTypeSubtitle", event.target.value)}
                          placeholder="MATCH"
                        />
                      </Field>
                    </>
                  )}
                  {form.gameType === "ベストX" && (
                    <Field label="ベストの数字">
                      <input
                        className="input"
                        type="number"
                        min="1"
                        step="1"
                        value={form.gameTypeBestOf}
                        onChange={(event) => updateField("gameTypeBestOf", event.target.value)}
                        placeholder="例：8"
                      />
                    </Field>
                  )}
                  <Field label="勝利条件">
                    <input
                      className="input"
                      value={form.victoryCondition}
                      onChange={(event) => updateField("victoryCondition", event.target.value)}
                      placeholder="2セット先取、3セット合計点など"
                    />
                  </Field>
                </section>

                <section className="editor-card">
                  <div className="card-heading">
                    <span className="step-number">
                      <LaIcon icon={lasTrophy} />
                    </span>
                    <h2 className="title is-5">Player</h2>
                  </div>
                  <p className="card-description">
                    2件の場合は対戦形式、3件以上の場合は選手ごとの一覧で表示します。
                  </p>
                  <div className="rank-list">
                    {form.players.map((player, index) => (
                      <div className="rank-editor" key={player.id}>
                        <div className="rank-top">
                          <strong>選手 {index + 1}</strong>
                          <button
                            className="button is-ghost is-small"
                            type="button"
                            disabled={form.players.length === 1}
                            onClick={() => removePlayer(player.id)}
                          >
                            <LaIcon icon={lasTrash} /> 削除
                          </button>
                        </div>
                        <div className="fields-grid player-fields-grid">
                          <Field label="選手名">
                            <input
                              className="input"
                              value={player.name}
                              onChange={(event) =>
                                updatePlayer(player.id, { name: event.target.value })
                              }
                              placeholder="選手名・チーム名"
                            />
                          </Field>
                          <Field label="セット数">
                            <input
                              className="input"
                              type="number"
                              min="0"
                              step="1"
                              value={player.sets}
                              onChange={(event) =>
                                updatePlayer(player.id, { sets: event.target.value })
                              }
                            />
                          </Field>
                          <Field label="勝敗（任意）">
                            <span className="select is-fullwidth">
                              <select
                                value={player.outcome}
                                onChange={(event) => {
                                  const outcome = event.target.value;
                                  updatePlayer(player.id, {
                                    outcome:
                                      outcome === "WIN" || outcome === "Lose" || outcome === "DRAW"
                                        ? outcome
                                        : "",
                                  });
                                }}
                              >
                                <option value="">表示しない</option>
                                <option value="WIN">WIN</option>
                                <option value="Lose">LOSE</option>
                                <option value="DRAW">DRAW</option>
                              </select>
                            </span>
                          </Field>
                          <Field label="サブ入力欄（任意）">
                            <input
                              className="input"
                              value={player.details}
                              onChange={(event) =>
                                updatePlayer(player.id, { details: event.target.value })
                              }
                              placeholder="所属・地域・チームメンバーなど"
                            />
                          </Field>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    className="button is-light add-rank"
                    type="button"
                    onClick={addPlayer}
                  >
                    <LaIcon icon={lasPlus} /> Playerを追加
                  </button>
                </section>
              </>
            )}

            <section className="editor-card">
              <div className="card-heading">
                <span className="step-number">
                  <LaIcon icon={lasComment} />
                </span>
                <h2 className="title is-5">Comment</h2>
              </div>
              <Field label="コメント">
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.comment}
                  onChange={(e) => updateField("comment", e.target.value)}
                  placeholder="大会の感想などを入力"
                />
              </Field>
              <Field label="Comment By">
                <input
                  className="input"
                  value={form.author}
                  onChange={(e) => updateField("author", e.target.value)}
                  placeholder="コメントした人"
                />
              </Field>
            </section>
          </div>
        </div>
      </main>
      <dialog
        className="preview-dialog"
        ref={dialogRef}
        aria-labelledby="modal-preview-title"
        onClose={() => setPreviewOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="modal-preview-heading">
          <h2 id="modal-preview-title" className="title is-5">
            <LaIcon icon={lasImage} /> Preview｜{form.mode === "match" ? "試合画像" : "大会画像"}
          </h2>
          <button
            className="button is-light"
            type="button"
            aria-label="プレビューを閉じる"
            onClick={() => dialogRef.current?.close()}
          >
            <LaIcon icon={lasTimes} />
          </button>
        </div>
        <canvas
          ref={modalCanvasRef}
          width={1080}
          height={1350}
          aria-label={`拡大された${form.mode === "match" ? "試合" : "大会結果"}画像`}
        />
      </dialog>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <RelatedLinks className="footer-link-groups" idPrefix="footer" />
          <p className="site-footer-brand">
            Mölkky Tulos · 全国モルックカレンダー
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
