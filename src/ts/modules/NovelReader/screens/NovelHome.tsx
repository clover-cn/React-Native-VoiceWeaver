import React, {memo, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  Image,
  ScrollView,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import {ReadingRecord} from '../utils/readerStorage';
import {useDebug} from '../debug';
import {AppImages} from '../../../../assets';
import bridge from '../../base/utils/bridge';
import {
  BOOKSHELF_ACCENT_PURPLE,
  BookshelfFilterPills,
  BookshelfGridCard,
  BookshelfListCard,
  BookshelfViewToggle,
} from '../components/BookshelfShared';
import {
  BookshelfFilterTab,
  BookshelfViewMode,
  confirmRemoveBookRecord,
  filterBookshelfRecords,
  getBookshelfTabCounts,
} from '../utils/bookshelfUtils';

/** 首页顶部横幅延展底色（与 index_banner.png 顶部深紫蓝衔接） */
const HOME_BANNER_TOP_BG = '#21234A';
/** 首页整体背景色（与横幅底部暖粉紫氛围自然过渡） */
const HOME_PAGE_BG = '#F7EFED';
const homeBannerSource = Image.resolveAssetSource(AppImages.homeBanner);
const HOME_BANNER_ASPECT_RATIO = homeBannerSource.width / homeBannerSource.height;
/** 渐变图在 40% 处转为不透明暖粉色，与横幅底边对齐。 */
const BANNER_FADE_OVERLAP = 0.4;

/** 音色库：4 柱单色琥珀音频律动波形 */
const VoiceWaveIcon = memo(() => (
  <View style={styles.waveIconBox}>
    <View style={[styles.voiceWaveBar, {height: 8}]} />
    <View style={[styles.voiceWaveBar, {height: 16}]} />
    <View style={[styles.voiceWaveBar, {height: 12}]} />
    <View style={[styles.voiceWaveBar, {height: 6}]} />
  </View>
));

/** 导入文章：极简单色文稿线框图标 */
const ArticleDocIcon = memo(() => (
  <View style={styles.docIconBox}>
    <View style={styles.docLine1} />
    <View style={styles.docLine2} />
    <View style={styles.docLine3} />
  </View>
));

/** 书源规则管理：单色经纬线框地球仪 */
const SourceGlobeIcon = memo(() => (
  <View style={styles.globeBox}>
    <View style={styles.globeEquator} />
    <View style={styles.globeMeridian} />
  </View>
));

interface NovelHomeProps {
  onNavigateSearch: () => void;
  onImportBook: () => void;
  onImportArticle: () => void;
  onManageBookSources: () => void;
  onOpenSettings: () => void;
  onOpenAudioLibrary?: () => void;
  onOpenBookshelf?: () => void;
  isImporting?: boolean;
  readingRecords: ReadingRecord[];
  onResumeReading: (record: ReadingRecord) => void;
  onRemoveRecord: (bookUrl: string) => void;
}

const SHELF_PADDING = 22;
const SHELF_GRID_GAP = 10;
const HOME_GRID_MAX_BOOKS = 7;

const NovelHome: React.FC<NovelHomeProps> = ({
  onNavigateSearch,
  onImportBook,
  onImportArticle,
  onManageBookSources,
  onOpenSettings,
  onOpenAudioLibrary,
  onOpenBookshelf,
  isImporting = false,
  readingRecords,
  onResumeReading,
  onRemoveRecord,
}) => {
  const debugCtx = useDebug();
  // 显式计算横幅高度，避免图片在滚动容器中按资源原始高度布局。
  const {width: windowWidth} = useWindowDimensions();
  const bannerHeight = windowWidth / HOME_BANNER_ASPECT_RATIO;
  const bannerFadeHeight = Math.min(72, bannerHeight * 0.46);
  const nativeTop =
    Platform.OS !== 'android' && Platform.OS !== 'ios'
      ? Number(bridge.getOhASData('topRectHeight', 0))
      : 0;
  const topInset = Number.isFinite(nativeTop) ? Math.max(0, nativeTop) : 0;

  const [isFloatingMenuOpen, setIsFloatingMenuOpen] = useState(false);
  const [shelfFilter, setShelfFilter] = useState<BookshelfFilterTab>('all');
  const [shelfViewMode, setShelfViewMode] = useState<BookshelfViewMode>('grid');
  const [isManagingShelf, setIsManagingShelf] = useState(false);
  // 悬浮菜单展开与微回弹缩放动画
  const menuAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isFloatingMenuOpen) {
      Animated.spring(menuAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(menuAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }).start();
    }
  }, [isFloatingMenuOpen, menuAnim]);

  useEffect(() => {
    if (isImporting) {
      setIsFloatingMenuOpen(false);
    }
  }, [isImporting]);

  const tabCounts = useMemo(
    () => getBookshelfTabCounts(readingRecords),
    [readingRecords],
  );
  const filteredShelfRecords = useMemo(
    () => filterBookshelfRecords(readingRecords, shelfFilter),
    [readingRecords, shelfFilter],
  );
  const previewGridRecords = useMemo(
    () => filteredShelfRecords.slice(0, HOME_GRID_MAX_BOOKS),
    [filteredShelfRecords],
  );
  const lastListenedUrl =
    readingRecords.length > 0 ? readingRecords[0].book.bookUrl : null;
  const gridCardWidth = Math.floor(
    (windowWidth - SHELF_PADDING * 2 - SHELF_GRID_GAP * 3) / 4,
  );
  const gridCardCoverHeight = Math.round(gridCardWidth * 1.18);

  // 最近收听/阅读的焦点书籍（排在第一本）
  const heroRecord = readingRecords.length > 0 ? readingRecords[0] : null;
  // 卡片只覆盖横幅底部渐变的一小段，给图内文案留出空间。
  const heroBannerOverlap = Math.min(12, bannerFadeHeight * 0.2);

  return (
    <View style={styles.container}>
      {Platform.OS === 'ios' && (
        <>
          <StatusBar barStyle="light-content" />
          <SafeAreaView style={styles.iosTopSafeArea} />
        </>
      )}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}>
        {/* 1. 顶部视觉横幅背景区（连续点击 3 下触发调试模式） */}
        <TouchableOpacity
          style={[
            styles.bannerContainer,
            !heroRecord && styles.bannerWithoutHero,
            topInset > 0 && {paddingTop: topInset},
          ]}
          onPress={() => debugCtx.registerTap()}
          activeOpacity={1}
          accessibilityRole="button"
          accessibilityLabel="VoiceWeaver 织音顶部横幅">
          <Image
            source={AppImages.homeBanner}
            style={{width: windowWidth, height: bannerHeight}}
            resizeMode="contain"
          />
        </TouchableOpacity>
        {/* 渐变跨过横幅底边，延伸到收听卡片背后。 */}
        <View
          style={[
            styles.bannerFadeOverlay,
            {
              top: topInset + bannerHeight - bannerFadeHeight * BANNER_FADE_OVERLAP,
            },
          ]}
          pointerEvents="none"
          accessible={false}>
          <Image
            source={AppImages.homeBannerFade}
            style={{width: windowWidth, height: bannerFadeHeight}}
            resizeMode="stretch"
          />
        </View>

        {/* 2. 声学搜索栏 */}
        {/* <TouchableOpacity
          style={styles.searchBar}
          onPress={onNavigateSearch}
          activeOpacity={0.85}>
          <Image source={AppImages.searchIcon} style={styles.searchIcon} />
          <Text style={styles.searchPlaceholder}>
            搜索你想听的小说、角色或作者…
          </Text>
        </TouchableOpacity> */}

        {/* 3. 【听书特色】正在收听焦点黑胶/立体卡片 (Hero Playing Card) */}
        {heroRecord && (
          <View style={[styles.heroSection, {marginTop: -heroBannerOverlap}]}>
            <TouchableOpacity
              style={styles.heroCard}
              disabled={isImporting}
              onPress={() => onResumeReading(heroRecord)}
              activeOpacity={0.9}>
              {/* 焦点卡片顶部标签栏 */}
              <View style={styles.heroTopRow}>
                <View style={styles.heroTag}>
                  <View style={styles.waveBarGroup}>
                    <View style={[styles.waveBar, styles.waveBar1]} />
                    <View style={[styles.waveBar, styles.waveBar2]} />
                    <View style={[styles.waveBar, styles.waveBar3]} />
                  </View>
                  <Text style={styles.heroTagText}>上次收听</Text>
                </View>
                <Text style={styles.heroSubHint}>点击一键继续演播 ›</Text>
              </View>

              {/* 焦点卡片主体：立体书封 + 详情 */}
              <View style={styles.heroBody}>
                {heroRecord.book.coverUrl ? (
                  <View style={styles.heroCoverWrapper}>
                    <Image
                      source={{uri: heroRecord.book.coverUrl}}
                      style={styles.heroCoverImage}
                      resizeMode="cover"
                    />
                    <View style={styles.heroCoverSpine} />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.heroCoverWrapper,
                      styles.heroCoverPlaceholder,
                    ]}>
                    <Image source={AppImages.defaultCover} style={styles.heroCoverImage} resizeMode="cover" />
                    <View style={styles.heroCoverSpine} />
                  </View>
                )}

                <View style={styles.heroInfo}>
                  <Text style={styles.heroTitle} numberOfLines={1}>
                    {heroRecord.book.name}
                  </Text>
                  <Text style={styles.heroAuthor} numberOfLines={1}>
                    {heroRecord.book.author || '未知作者'}
                  </Text>
                  <View style={styles.heroChapterBadge}>
                    <Text style={styles.heroChapterText} numberOfLines={1}>
                      {heroRecord.currentChapter?.title ||
                        heroRecord.book.intro ||
                        '继续上一次的阅读篇章'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* 底部收听进度与快捷播放按钮 */}
              <View style={styles.heroFooter}>
                <View style={styles.heroProgressWrap}>
                  <View style={styles.heroProgressLabelRow}>
                    <Text style={styles.heroProgressTitle}>
                      {heroRecord.book.sourceType === 'local_txt'
                        ? '本地 TXT 离线有声书'
                        : heroRecord.book.sourceType === 'local_web_novel'
                        ? '网页导入 · 可离线阅读'
                        : '网络精选书源 · 智能角色分镜'}
                    </Text>
                    <Text style={styles.heroProgressStatus}>随时畅听</Text>
                  </View>
                  <View style={styles.heroProgressBarTrack}>
                    <View style={styles.heroProgressBarFill} />
                  </View>
                </View>
                <View style={styles.heroPlayButton}>
                  <Image
                    source={AppImages.play}
                    style={styles.heroPlayIcon}
                    resizeMode="contain"
                  />
                </View>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* 4. 我的书架 */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>我的书架</Text>
            <Text style={styles.sectionCountText}>
              共 {readingRecords.length} 本
            </Text>
          </View>
          {readingRecords.length > 0 && (
            <View style={styles.sectionActionsRow}>
              <TouchableOpacity
                style={[
                  styles.manageBtn,
                  isManagingShelf && styles.manageBtnActive,
                ]}
                onPress={() => setIsManagingShelf(prev => !prev)}
                activeOpacity={0.75}>
                <Text
                  style={[
                    styles.manageBtnText,
                    isManagingShelf && styles.manageBtnTextActive,
                  ]}>
                  {isManagingShelf ? '完成' : '管理'}
                </Text>
              </TouchableOpacity>
              <BookshelfViewToggle
                viewMode={shelfViewMode}
                onChangeViewMode={setShelfViewMode}
              />
            </View>
          )}
        </View>

        {readingRecords.length > 0 ? (
          <>
            <View style={styles.shelfFilterWrap}>
              <BookshelfFilterPills
                activeFilter={shelfFilter}
                onChangeFilter={setShelfFilter}
                counts={tabCounts}
              />
            </View>

            {shelfViewMode === 'grid' ? (
              <View style={styles.shelfGrid}>
                {previewGridRecords.map(record => (
                  <BookshelfGridCard
                    key={record.book.bookUrl}
                    record={record}
                    width={gridCardWidth}
                    isLastListened={record.book.bookUrl === lastListenedUrl}
                    isManaging={isManagingShelf}
                    disabled={isImporting}
                    subtitleMode="chapter"
                    onPress={onResumeReading}
                    onLongPress={item =>
                      confirmRemoveBookRecord(item, onRemoveRecord)
                    }
                  />
                ))}
                {/* 查看全部入口卡片 */}
                {onOpenBookshelf && (
                  <TouchableOpacity
                    style={[
                      styles.viewAllCard,
                      {width: gridCardWidth, height: gridCardCoverHeight},
                    ]}
                    onPress={onOpenBookshelf}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="查看全部书籍">
                    <Text style={styles.viewAllPlus}>＋</Text>
                    <Text style={styles.viewAllTitle}>查看全部</Text>
                    <Text style={styles.viewAllCount}>
                      {readingRecords.length} 本 ›
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.shelfListWrap}>
                {filteredShelfRecords.length > 0 ? (
                  filteredShelfRecords.map(record => (
                    <BookshelfListCard
                      key={record.book.bookUrl}
                      record={record}
                      isLastListened={record.book.bookUrl === lastListenedUrl}
                      isManaging={isManagingShelf}
                      disabled={isImporting}
                      onPress={onResumeReading}
                      onLongPress={item =>
                        confirmRemoveBookRecord(item, onRemoveRecord)
                      }
                    />
                  ))
                ) : (
                  <View style={styles.emptyFilterCard}>
                    <Text style={styles.emptyFilterText}>
                      当前分类暂无书籍
                    </Text>
                  </View>
                )}
                {onOpenBookshelf && (
                  <TouchableOpacity
                    style={styles.listViewAllBtn}
                    onPress={onOpenBookshelf}
                    activeOpacity={0.8}>
                    <Text style={styles.listViewAllText}>
                      查看全部 {readingRecords.length} 本书籍 ›
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📚</Text>
            <Text style={styles.emptyTitle}>书架还没有书籍</Text>
            <Text style={styles.emptyDesc}>
              点击右下角「＋」导入网页章节或本地 TXT 小说。
            </Text>
          </View>
        )}
      </ScrollView>

      {/* 5. 悬浮菜单背景遮罩 */}
      {isFloatingMenuOpen && (
        <Animated.View style={[styles.menuBackdrop, {opacity: menuAnim}]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsFloatingMenuOpen(false)}
            accessibilityLabel="关闭悬浮菜单"
          />
        </Animated.View>
      )}

      {/* 6. 【重构核心】右下角一体化多功能浮动卡片 (Unified Popover Card) */}
      <View style={styles.floatingMenu}>
        {isFloatingMenuOpen ? (
          <Animated.View
            style={[
              styles.menuCard,
              {
                opacity: menuAnim,
                transform: [
                  {
                    scale: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.92, 1],
                    }),
                  },
                  {
                    translateY: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12, 0],
                    }),
                  },
                ],
              },
            ]}>
            {/* 单独裁切背景层，保留菜单外侧阴影。 */}
            <View style={styles.menuBackground} pointerEvents="none">
              <Image
                source={AppImages.warmPanelGradient}
                style={styles.menuGradientImage}
                resizeMode="stretch"
              />
              <Image
                source={AppImages.bottomStreamBg}
                style={styles.menuBottomStreamImage}
                resizeMode="stretch"
              />
            </View>
            {/* 分组 1：听书与音效系统 */}
            <TouchableOpacity
              style={styles.menuRow}
              activeOpacity={0.72}
              onPress={() => {
                setIsFloatingMenuOpen(false);
                onOpenSettings();
              }}
              accessibilityRole="button"
              accessibilityLabel="听书与 API 设置">
              <View style={styles.menuItemIconBg}>
                <Image
                  source={AppImages.setting}
                  style={styles.menuIconImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.menuItemTextCol}>
                <Text style={styles.menuItemTitle}>听书与 API 设置</Text>
                <Text style={styles.menuItemSub}>
                  正文解析 / TTS 模型 / 预取参数
                </Text>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity
              style={styles.menuRow}
              activeOpacity={0.72}
              onPress={() => {
                setIsFloatingMenuOpen(false);
                if (onOpenAudioLibrary) {
                  onOpenAudioLibrary();
                } else {
                  onOpenSettings();
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="音色库与参考录音">
              <View style={styles.menuItemIconBg}>
                <VoiceWaveIcon />
              </View>
              <View style={styles.menuItemTextCol}>
                <Text style={styles.menuItemTitle}>音色库与参考录音</Text>
                <Text style={styles.menuItemSub}>管理演播声音与克隆音色</Text>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>

            {/* 优雅分组细分割线 */}
            <View style={styles.menuDivider} />

            {/* 分组 2：内容导入与网络书源 */}
            <TouchableOpacity
              style={styles.menuRow}
              activeOpacity={0.72}
              disabled={isImporting}
              accessibilityRole="button"
              accessibilityLabel="导入文章"
              onPress={() => {
                setIsFloatingMenuOpen(false);
                onImportArticle();
              }}>
              <View style={styles.menuItemIconBg}>
                <ArticleDocIcon />
              </View>
              <View style={styles.menuItemTextCol}>
                <Text style={styles.menuItemTitle}>导入文章</Text>
                <Text style={styles.menuItemSub}>网页 / 本地 TXT / 粘贴文字</Text>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity
              style={styles.menuRow}
              activeOpacity={0.72}
              onPress={() => {
                setIsFloatingMenuOpen(false);
                onImportBook();
              }}
              disabled={isImporting}
              accessibilityRole="button"
              accessibilityLabel="导入书籍">
              <View style={styles.menuItemIconBg}>
                <Image
                  source={AppImages.imp}
                  style={styles.menuIconImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.menuItemTextCol}>
                <Text style={styles.menuItemTitle}>
                  {isImporting ? '导入解析中…' : '导入小说'}
                </Text>
                <Text style={styles.menuItemSub}>网页抓取 / 本地 TXT</Text>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>
            {/* <View style={styles.menuDivider} /> */}
            {/* <TouchableOpacity
              style={styles.menuRow}
              activeOpacity={0.72}
              onPress={() => {
                setIsFloatingMenuOpen(false);
                onManageBookSources();
              }}
              accessibilityRole="button"
              accessibilityLabel="书源管理">
              <View style={styles.menuItemIconBg}>
                <SourceGlobeIcon />
              </View>
              <View style={styles.menuItemTextCol}>
                <Text style={styles.menuItemTitle}>书源规则管理</Text>
                <Text style={styles.menuItemSub}>管理与测试网络小说书源</Text>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity> */}
          </Animated.View>
        ) : null}

        {/* 主悬浮球 */}
        <TouchableOpacity
          style={[
            styles.floatingButton,
            isFloatingMenuOpen && styles.floatingButtonActive,
          ]}
          activeOpacity={0.88}
          disabled={isImporting}
          onPress={() => setIsFloatingMenuOpen(open => !open)}
          accessibilityRole="button"
          accessibilityLabel={isFloatingMenuOpen ? '关闭菜单' : '打开操作菜单'}>
          <Text
            style={[
              styles.floatingButtonText,
              isFloatingMenuOpen && styles.floatingButtonTextOpen,
            ]}>
            {isFloatingMenuOpen ? '×' : '＋'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 导入中蒙层 */}
      {isImporting ? (
        <View
          style={styles.importingOverlay}
          accessibilityRole="progressbar"
          accessibilityLabel="导入中">
          <View style={styles.importingPanel}>
            <ActivityIndicator size="large" color="#D97706" />
            <Text style={styles.importingTitle}>正在导入有声书</Text>
            <Text style={styles.importingDesc}>
              正在解析章节结构并进行本地安全校验…
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: HOME_PAGE_BG, // 与顶部横幅暖粉紫氛围衔接的浅粉米白底色
  },
  iosTopSafeArea: {
    flex: 0,
    backgroundColor: HOME_BANNER_TOP_BG,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  // 1. 顶部视觉横幅背景区
  bannerContainer: {
    width: '100%',
    backgroundColor: HOME_BANNER_TOP_BG,
    overflow: 'hidden',
  },
  bannerWithoutHero: {
    marginBottom: 8,
  },
  bannerFadeOverlay: {
    position: 'absolute',
    left: 0,
  },

  // 2. 声学搜索栏
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 22,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#EFECE6',
    shadowColor: '#1C1917',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 10,
    width: 15,
    height: 15,
  },
  searchPlaceholder: {
    color: '#A8A29E',
    fontSize: 14,
    flex: 1,
  },

  // 3. 焦点收听 Hero 卡片
  heroSection: {
    marginHorizontal: 22,
    marginBottom: 24,
    zIndex: 1,
  },
  heroCard: {
    backgroundColor: '#26201B', // 质感深胡桃焦糖木色
    borderRadius: 22,
    padding: 18,
    shadowColor: '#1C1917',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  waveBarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 6,
    height: 12,
  },
  waveBar: {
    width: 2.5,
    backgroundColor: '#F59E0B',
    borderRadius: 1.5,
    marginHorizontal: 1,
  },
  waveBar1: {
    height: 7,
  },
  waveBar2: {
    height: 12,
  },
  waveBar3: {
    height: 9,
  },
  heroTagText: {
    fontSize: 11,
    color: '#FDE68A',
    fontWeight: '700',
  },
  heroSubHint: {
    fontSize: 11,
    color: '#A8A29E',
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroCoverWrapper: {
    width: 60,
    height: 80,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#3E342D',
    marginRight: 16,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  heroCoverImage: {
    width: '100%',
    height: '100%',
  },
  heroCoverPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4B3F35',
  },
  heroCoverText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#F59E0B',
  },
  heroCoverSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroAuthor: {
    fontSize: 12,
    color: '#D4A373',
    marginTop: 3,
  },
  heroChapterBadge: {
    marginTop: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  heroChapterText: {
    fontSize: 11,
    color: '#E7E5E4',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroProgressWrap: {
    flex: 1,
    marginRight: 14,
  },
  heroProgressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  heroProgressTitle: {
    fontSize: 10,
    color: '#A8A29E',
  },
  heroProgressStatus: {
    fontSize: 10,
    color: '#F59E0B',
    fontWeight: '600',
  },
  heroProgressBarTrack: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  heroProgressBarFill: {
    width: '45%',
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 2,
  },
  heroPlayButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPlayIcon: {
    width: 40,
    height: 40,
  },

  // 4. 我的书架
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SHELF_PADDING,
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#241B29',
    letterSpacing: -0.3,
  },
  sectionCountText: {
    marginLeft: 8,
    fontSize: 12.5,
    fontWeight: '500',
    color: '#7D6E78',
  },
  sectionActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manageBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#F3ECEE',
    borderWidth: 1,
    borderColor: '#E8DDE1',
  },
  manageBtnActive: {
    backgroundColor: BOOKSHELF_ACCENT_PURPLE,
    borderColor: BOOKSHELF_ACCENT_PURPLE,
  },
  manageBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4E414C',
  },
  manageBtnTextActive: {
    color: '#FFFFFF',
  },
  shelfFilterWrap: {
    paddingHorizontal: SHELF_PADDING,
    marginBottom: 14,
  },
  shelfGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SHELF_PADDING,
    gap: SHELF_GRID_GAP,
  },
  viewAllCard: {
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderColor: '#E4D8DD',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  viewAllPlus: {
    fontSize: 22,
    fontWeight: '400',
    color: '#4E414C',
    marginBottom: 6,
  },
  viewAllTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#241B29',
  },
  viewAllCount: {
    marginTop: 2,
    fontSize: 11,
    color: '#7D6E78',
  },
  shelfListWrap: {
    paddingHorizontal: SHELF_PADDING,
  },
  emptyFilterCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderRadius: 14,
    paddingVertical: 24,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EAE0E3',
  },
  emptyFilterText: {
    fontSize: 13,
    color: '#7D6E78',
  },
  listViewAllBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: '#E8DDE1',
  },
  listViewAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: BOOKSHELF_ACCENT_PURPLE,
  },
  emptyCard: {
    marginHorizontal: 22,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EFECE6',
    borderStyle: 'dashed',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#78716C',
    lineHeight: 19,
    textAlign: 'center',
  },

  // 5. 悬浮菜单背景遮罩
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
    zIndex: 20,
  },

  // 6. 右下角超级多功能一体化浮动卡片 (Unified Popover Card)
  floatingMenu: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    alignItems: 'flex-end',
    zIndex: 25,
  },
  menuCard: {
    width: 270,
    backgroundColor: '#FAEEEC',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EFECE6',
    paddingVertical: 6,
    marginBottom: 14,
    shadowColor: '#1C1917',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 12,
  },
  menuBackground: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 21,
    overflow: 'hidden',
  },
  menuGradientImage: {
    width: '100%',
    height: '100%',
  },
  menuBottomStreamImage: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    height: 46,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F5F2EB',
    marginVertical: 4,
    marginHorizontal: 14,
  },
  menuItemIconBg: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FAF5ED',
    borderWidth: 1,
    borderColor: '#EFE8DE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuIconImage: {
    width: 18,
    height: 18,
    tintColor: '#B45309',
  },
  waveIconBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
    width: 18,
    height: 18,
  },
  voiceWaveBar: {
    width: 2.5,
    backgroundColor: '#B45309',
    borderRadius: 1.5,
  },
  docIconBox: {
    width: 15,
    height: 18,
    borderWidth: 1.5,
    borderColor: '#B45309',
    borderRadius: 3,
    paddingHorizontal: 2,
    justifyContent: 'center',
    gap: 2.5,
  },
  docLine1: {
    width: 7,
    height: 1.5,
    backgroundColor: '#B45309',
    borderRadius: 1,
  },
  docLine2: {
    width: 9,
    height: 1.5,
    backgroundColor: '#B45309',
    borderRadius: 1,
  },
  docLine3: {
    width: 6,
    height: 1.5,
    backgroundColor: '#B45309',
    borderRadius: 1,
  },
  globeBox: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#B45309',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  globeEquator: {
    position: 'absolute',
    width: '100%',
    height: 1.5,
    backgroundColor: '#B45309',
  },
  globeMeridian: {
    width: 8,
    height: '100%',
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: '#B45309',
  },
  menuItemTextCol: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1917',
  },
  menuItemSub: {
    fontSize: 10.5,
    color: '#78716C',
    marginTop: 1.5,
  },
  menuChevron: {
    fontSize: 15,
    color: '#D6D3D1',
    fontWeight: '600',
    marginLeft: 6,
  },
  floatingButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D97706', // 琥珀暖金主色
    shadowColor: '#D97706',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  floatingButtonActive: {
    backgroundColor: '#1C1917',
    shadowColor: '#1C1917',
  },
  floatingButtonText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '300',
    lineHeight: 34,
    marginTop: -2,
  },
  floatingButtonTextOpen: {
    fontSize: 32,
    marginTop: -2,
  },

  // 7. 导入中加载中蒙层
  importingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(247, 239, 237, 0.86)',
  },
  importingPanel: {
    minWidth: 200,
    maxWidth: 300,
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderWidth: 1,
    borderColor: '#EFECE6',
    shadowColor: '#1C1917',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6,
  },
  importingTitle: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1917',
  },
  importingDesc: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    color: '#78716C',
    textAlign: 'center',
  },
});

export default NovelHome;
