import type { Locale } from '../types/embroidery';

export interface Translations {
  nav: {
    catalog: string;
    converter: string;
    import: string;
    library: string;
    history: string;
    formats: string;
    bag: string;
  };
  utility: {
    tagline: string;
    language: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    ctaConverter: string;
    ctaCatalog: string;
    supportedLine: string;
  };
  catalog: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allCategories: string;
    categories: {
      botanical: string;
      geometric: string;
      monogram: string;
      emblems: string;
      borders: string;
    };
    stitches: string;
    colors: string;
    viewDetails: string;
    quickConvert: string;
    addToBag: string;
    addedToBag: string;
    noResults: string;
    clearSearch: string;
    studioPhoto: string;
    liveStitches: string;
    hoopCompatibility: string;
    chooseFormat: string;
    openInConverter: string;
    instantDownloadNote: string;
    stitchPreviewLabel: string;
  };
  craftsmanship: {
    title: string;
    subtitle: string;
    items: Array<{ title: string; body: string }>;
  };
  converter: {
    title: string;
    subtitle: string;
    dropTitle: string;
    dropHint: string;
    browseFiles: string;
    loadSample: string;
    batchQueue: string;
    filesCount: string;
    addMore: string;
    clearQueue: string;
    noFileTitle: string;
    noFileBody: string;
    tabs: {
      transform: string;
      threads: string;
      export: string;
    };
    canvas: {
      play: string;
      pause: string;
      reset: string;
      speed: string;
      jumps: string;
      grid: string;
      hoop: string;
      noHoop: string;
      zoomIn: string;
      zoomOut: string;
      fit: string;
      fitsHoop: string;
      exceedsHoop: string;
      rotatedFits: string;
      stitchProgress: string;
    };
    stats: {
      dimensions: string;
      stitches: string;
      jumps: string;
      colors: string;
    };
    transform: {
      rotation: string;
      rotateLeft: string;
      rotateRight: string;
      flipHorizontal: string;
      flipVertical: string;
      resize: string;
      widthMm: string;
      heightMm: string;
      scalePercent: string;
      lockAspect: string;
      centerOrigin: string;
      resetAll: string;
      density: string;
      densityWider: string;
      densityTighter: string;
      avgSpacing: string;
    };
    threads: {
      title: string;
      subtitle: string;
      colorStop: string;
      hideLayer: string;
      showLayer: string;
      resetColors: string;
    };
    export: {
      targetFormats: string;
      selectAll: string;
      singleDownload: string;
      batchZip: string;
      applyToAll: string;
      exporting: string;
      savedNotice: string;
    };
    parseError: string;
  };
  bag: {
    title: string;
    emptyTitle: string;
    emptyBody: string;
    browseCatalog: string;
    remove: string;
    formatLabel: string;
    subtotal: string;
    emailLabel: string;
    emailPlaceholder: string;
    checkoutButton: string;
    demoNote: string;
    orderConfirmed: string;
    orderNumber: string;
    downloadNow: string;
    downloadAllZip: string;
    continueShopping: string;
  };
  history: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    clearAll: string;
    emptyTitle: string;
    emptyBody: string;
    startConverting: string;
    colFile: string;
    colRoute: string;
    colSize: string;
    colStitches: string;
    colTransforms: string;
    colDate: string;
    colActions: string;
    redownload: string;
    reopen: string;
    delete: string;
    unavailablePayload: string;
  };
  formats: {
    title: string;
    subtitle: string;
    colFormat: string;
    colMachines: string;
    colReadWrite: string;
    colColors: string;
    colNotes: string;
    readWriteBoth: string;
    readOnly: string;
    yesEmbedded: string;
    noExternal: string;
    vectorOut: string;
    ctaTitle: string;
    ctaBody: string;
    ctaBtn: string;
  };
  footer: {
    rights: string;
    note: string;
  };
  toast: {
    downloaded: string;
    zipReady: string;
    addedBag: string;
    loadedStudio: string;
    clearedHistory: string;
    publishedItems: string;
  };
  importer: {
    title: string;
    subtitle: string;
    tabUrl: string;
    tabHtml: string;
    tabCsv: string;
    htmlLabel: string;
    htmlPlaceholder: string;
    htmlSteps: string;
    htmlParseBtn: string;
    htmlUploadFileBtn: string;
    htmlNoItems: string;
    htmlExtractedBanner: string;
    urlLabel: string;
    urlPlaceholder: string;
    urlHint: string;
    fetchBtn: string;
    fetchingBtn: string;
    csvDropTitle: string;
    csvDropHint: string;
    csvChooseBtn: string;
    autoTranslateBtn: string;
    translatingBtn: string;
    stagingTitle: string;
    selectedCount: string;
    selectAll: string;
    deselectAll: string;
    publishBtn: string;
    clearStaging: string;
    colInclude: string;
    colTitle: string;
    colCategory: string;
    colPrice: string;
    colPattern: string;
    colSource: string;
    sourcesTitle: string;
    noItemsFound: string;
    publishedTitle: string;
    publishedSubtitle: string;
    removeImported: string;
    clearAllImported: string;
    viewStorefront: string;
    importedBadge: string;
    openOriginal: string;
    brandNamePlaceholder: string;
    priceAdjustLabel: string;
    rewriteAndSaveBtn: string;
    rewritingProgress: string;
    saveRawToLibraryBtn: string;
    viewLibraryBtn: string;
  };
  library: {
    title: string;
    subtitle: string;
    prepareMore: string;
    exportCsv: string;
    saveBackup: string;
    restoreBackup: string;
    emptyTitle: string;
    emptyBody: string;
    goToStudio: string;
    searchPlaceholder: string;
    clearAll: string;
    localStorageNote: string;
    statuses: {
      all: string;
      draft: string;
      ready: string;
      listed: string;
    };
    statusLabel: string;
    previewNew: string;
    previewOriginal: string;
    stitchBase: string;
    category: string;
    colorTheme: string;
    redesignTip: string;
    openConverter: string;
    viewReference: string;
    rewriteBtn: string;
    copyAll: string;
    copy: string;
    copyTags: string;
    titleField: string;
    tagsField: string;
    descField: string;
    addTagPlaceholder: string;
    copied: string;
    rewrittenOne: string;
    exportedCsv: string;
    exportedJson: string;
    invalidBackup: string;
    restoredCount: string;
    savedToLibrary: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    nav: {
      catalog: 'Catalog',
      converter: 'Converter',
      import: 'Etsy Studio',
      library: 'My Library',
      history: 'History',
      formats: 'Formats',
      bag: 'Bag',
    },
    utility: {
      tagline: 'Private browser-side conversion · No registration required',
      language: 'Language',
    },
    hero: {
      kicker: 'Machine Embroidery Studio & Archive',
      title: 'Convert, simulate, and collect precision stitch files',
      subtitle:
        'Transform PES, DST, JEF, EXP, VP3, PEC, and XXX files directly in your browser. Inspect every thread stop, resize for your hoop, and batch-export ready-to-stitch ZIP archives.',
      ctaConverter: 'Open Converter',
      ctaCatalog: 'Browse Catalog',
      supportedLine: 'Supported formats: PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    catalog: {
      title: 'Featured Designs',
      subtitle: 'Ready-to-stitch motifs backed by real stitch vectors. Buy for instant multi-format download or customize live in the studio.',
      searchPlaceholder: 'Search designs, motifs, hoops...',
      allCategories: 'All',
      categories: {
        botanical: 'Botanical',
        geometric: 'Geometric',
        monogram: 'Monogram',
        emblems: 'Emblems',
        borders: 'Borders',
      },
      stitches: 'stitches',
      colors: 'colors',
      viewDetails: 'Inspect',
      quickConvert: 'Open in Converter',
      addToBag: 'Add to Bag',
      addedToBag: 'In Bag',
      noResults: 'No designs match your search.',
      clearSearch: 'Reset filters',
      studioPhoto: 'Studio Linen',
      liveStitches: 'Live Stitch Map',
      hoopCompatibility: 'Recommended Hoops',
      chooseFormat: 'Primary Delivery Format',
      openInConverter: 'Customize in Converter',
      instantDownloadNote: 'Instant local download includes full stitch inspection and unlimited format re-export.',
      stitchPreviewLabel: 'Real-time stitch density preview',
    },
    craftsmanship: {
      title: 'Built for everyday embroidery workflows',
      subtitle: 'Every file stays on your device from upload to ZIP download.',
      items: [
        {
          title: '01. Accurate Binary Conversion',
          body: 'Encode and decode Tajima DST ternary records, Brother PES/PEC blocks, Janome JEF headers, Melco EXP escapes, and Viking VP3 packages cleanly.',
        },
        {
          title: '02. Real-Time Stitch Simulator',
          body: 'Step through needle drops at up to 10× speed, toggle jump threads, isolate individual thread colors, and confirm clearance inside standard hoop sizes.',
        },
        {
          title: '03. Batch Transforms & ZIP Export',
          body: 'Rotate, mirror, resize in millimeters, and package multiple designs across several machine formats into one neatly organized ZIP archive.',
        },
      ],
    },
    converter: {
      title: 'Converter Studio',
      subtitle: 'Upload embroidery files or load a catalog design to inspect, transform, recolor, and convert locally.',
      dropTitle: 'Drop embroidery files here',
      dropHint: 'Supports .PES, .DST, .JEF, .EXP, .VP3, .PEC, .XXX (batch upload enabled)',
      browseFiles: 'Choose Files',
      loadSample: 'Load Sample Pattern',
      batchQueue: 'Batch Queue',
      filesCount: 'files',
      addMore: 'Add files',
      clearQueue: 'Clear all',
      noFileTitle: 'Ready to inspect your first stitch file',
      noFileBody: 'Drop one or more embroidery files above, pick a sample design, or launch any pattern directly from the catalog.',
      tabs: {
        transform: 'Transform',
        threads: 'Threads',
        export: 'Export',
      },
      canvas: {
        play: 'Play',
        pause: 'Pause',
        reset: 'Restart',
        speed: 'Speed',
        jumps: 'Jumps',
        grid: 'Grid',
        hoop: 'Hoop',
        noHoop: 'None',
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        fit: 'Fit',
        fitsHoop: 'Fits inside hoop',
        exceedsHoop: 'Exceeds hoop',
        rotatedFits: 'Fits if rotated 90°',
        stitchProgress: 'Stitch',
      },
      stats: {
        dimensions: 'Dimensions',
        stitches: 'Stitches',
        jumps: 'Jumps',
        colors: 'Colors',
      },
      transform: {
        rotation: 'Rotation',
        rotateLeft: 'Rotate −90°',
        rotateRight: 'Rotate +90°',
        flipHorizontal: 'Mirror H',
        flipVertical: 'Mirror V',
        resize: 'Size & Scale',
        widthMm: 'Width (mm)',
        heightMm: 'Height (mm)',
        scalePercent: 'Scale (%)',
        lockAspect: 'Lock aspect ratio',
        centerOrigin: 'Auto-center origin',
        resetAll: 'Reset Transforms',
        density: 'Stitch Density',
        densityWider: 'Wider spacing',
        densityTighter: 'Tighter spacing',
        avgSpacing: 'avg',
      },
      threads: {
        title: 'Thread Color Stops',
        subtitle: 'Select a swatch to recolor a stop or toggle visibility to inspect layers.',
        colorStop: 'Stop',
        hideLayer: 'Hide layer',
        showLayer: 'Show layer',
        resetColors: 'Restore Original Colors',
      },
      export: {
        targetFormats: 'Target Formats',
        selectAll: 'Select all',
        singleDownload: 'Download Active File',
        batchZip: 'Convert Queue & Download ZIP',
        applyToAll: 'Apply target formats to all queued files',
        exporting: 'Bundling ZIP...',
        savedNotice: 'Conversions are automatically recorded in your browser history.',
      },
      parseError: 'Could not parse file',
    },
    bag: {
      title: 'Your Bag',
      emptyTitle: 'Your bag is empty',
      emptyBody: 'Explore the catalog to add ready-to-stitch embroidery patterns with instant multi-format delivery.',
      browseCatalog: 'Browse Catalog',
      remove: 'Remove',
      formatLabel: 'Format',
      subtotal: 'Subtotal',
      emailLabel: 'Receipt Email (local demo)',
      emailPlaceholder: 'you@atelier.com',
      checkoutButton: 'Complete Instant Order',
      demoNote: 'Simulated storefront checkout — no real payment is charged. Real embroidery files unlock immediately.',
      orderConfirmed: 'Order confirmed',
      orderNumber: 'Order',
      downloadNow: 'Download',
      downloadAllZip: 'Download All as ZIP',
      continueShopping: 'Continue Browsing',
    },
    history: {
      title: 'Conversion History',
      subtitle: 'Saved privately in your browser storage. Re-download or re-open any past conversion in the studio.',
      searchPlaceholder: 'Filter by filename or format...',
      clearAll: 'Clear History',
      emptyTitle: 'No conversions recorded yet',
      emptyBody: 'Convert any embroidery file in the studio to build a local archive you can re-download anytime.',
      startConverting: 'Open Converter',
      colFile: 'Design',
      colRoute: 'Conversion',
      colSize: 'Size (mm)',
      colStitches: 'Stitches',
      colTransforms: 'Transforms',
      colDate: 'Date',
      colActions: 'Actions',
      redownload: 'Download',
      reopen: 'Open',
      delete: 'Delete',
      unavailablePayload: 'Large file metadata saved without inline binary copy.',
    },
    formats: {
      title: 'Format Compatibility Matrix',
      subtitle: 'Reference guide for machine embroidery formats supported in FilAtelier.',
      colFormat: 'Format',
      colMachines: 'Machine Brands',
      colReadWrite: 'Support',
      colColors: 'Color Data',
      colNotes: 'Technical Notes',
      readWriteBoth: 'Read & Write',
      readOnly: 'Read Only',
      yesEmbedded: 'Embedded',
      noExternal: 'Default palette',
      vectorOut: 'Vector preview',
      ctaTitle: 'Need to convert a design for another hoop?',
      ctaBody: 'Load your file directly in the studio to resize, rotate, and export across all major formats.',
      ctaBtn: 'Launch Studio',
    },
    footer: {
      rights: '© 2026 FilAtelier. All conversions happen locally in your browser.',
      note: 'PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    toast: {
      downloaded: 'Downloaded',
      zipReady: 'ZIP archive downloaded',
      addedBag: 'Added to bag',
      loadedStudio: 'Loaded in Converter Studio',
      clearedHistory: 'Conversion history cleared',
      publishedItems: 'Published to catalog',
    },
    importer: {
      title: 'Import from Etsy',
      subtitle:
        'Paste an Etsy shop or listing URL—or upload your EtsyListingsDownload.csv export—to pull products, auto-translate them into EN / FR / AR, and publish them into your storefront.',
      tabUrl: 'Etsy URL',
      tabHtml: 'HTML Source',
      tabCsv: 'Etsy CSV Export',
      htmlLabel: 'Paste Etsy Page Source Code',
      htmlPlaceholder: '<!doctype html> ... paste full View Source (Ctrl+U / Cmd+Opt+U) from any Etsy shop or listing page',
      htmlSteps: '1. Open the Etsy shop or listing in your browser  ·  2. Press Ctrl+U (or Cmd+Opt+U) and copy all  ·  3. Paste below or drop a saved .html file',
      htmlParseBtn: 'Extract Products from HTML',
      htmlUploadFileBtn: 'Upload .html file',
      htmlNoItems: 'No Etsy products found in that HTML snippet. Make sure you copied the full page source (Ctrl+U) after the page finished loading.',
      htmlExtractedBanner: 'Extracted products directly from page source — 100% locally in your browser.',
      urlLabel: 'Etsy Shop or Listing URL',
      urlPlaceholder: 'https://www.etsy.com/shop/YourShopName',
      urlHint: 'Supports public /shop/Name and /listing/ID links. For 100% of large catalogs, use your Etsy CSV export.',
      fetchBtn: 'Import Products',
      fetchingBtn: 'Importing...',
      csvDropTitle: 'Drop your EtsyListingsDownload.csv here',
      csvDropHint: 'Export from Etsy: Shop Manager → Settings → Options → Download Data',
      csvChooseBtn: 'Choose CSV File',
      autoTranslateBtn: 'Auto-translate EN / FR / AR',
      translatingBtn: 'Translating...',
      stagingTitle: 'Review Imported Products',
      selectedCount: 'selected',
      selectAll: 'Select all',
      deselectAll: 'Deselect',
      publishBtn: 'Publish Selected to Catalog',
      clearStaging: 'Clear list',
      colInclude: 'Use',
      colTitle: 'Product Title',
      colCategory: 'Category',
      colPrice: 'Price ($)',
      colPattern: 'Stitch Base',
      colSource: 'Source',
      sourcesTitle: 'Verified sources used',
      noItemsFound: 'No public listings were returned for that link. Etsy sometimes restricts external previews—try uploading your EtsyListingsDownload.csv export instead.',
      publishedTitle: 'Published Imported Products',
      publishedSubtitle: 'These items are live in your FilAtelier storefront and ready for conversion or bag download.',
      removeImported: 'Remove',
      clearAllImported: 'Remove All Imported',
      viewStorefront: 'View in Catalog',
      importedBadge: 'Etsy',
      openOriginal: 'Open on Etsy',
      brandNamePlaceholder: 'Your shop name (optional)',
      priceAdjustLabel: 'Price %',
      rewriteAndSaveBtn: 'Rewrite for Etsy & Save',
      rewritingProgress: 'Rewriting',
      saveRawToLibraryBtn: 'Save As-Is to Library',
      viewLibraryBtn: 'Open My Library',
    },
    library: {
      title: 'My Etsy Library',
      subtitle: 'All your rewritten, redesigned Etsy listings stay saved here ready to copy, tweak, convert to PES/DST, or export as CSV.',
      prepareMore: 'Prepare More',
      exportCsv: 'Export CSV',
      saveBackup: 'Save Backup',
      restoreBackup: 'Restore',
      emptyTitle: 'Your saved library is empty',
      emptyBody: 'Paste any Etsy page source in Etsy Studio to rewrite titles, 13 tags, descriptions, and color palettes — everything saves right here.',
      goToStudio: 'Open Etsy Studio',
      searchPlaceholder: 'Search titles, tags, notes...',
      clearAll: 'Clear Library',
      localStorageNote: 'Saved automatically in this browser. Use Save Backup (.json) anytime to keep a portable copy.',
      statuses: {
        all: 'All',
        draft: 'Draft',
        ready: 'Ready',
        listed: 'Listed',
      },
      statusLabel: 'Status',
      previewNew: 'New Design',
      previewOriginal: 'Reference',
      stitchBase: 'Stitch Base',
      category: 'Category',
      colorTheme: 'Color Palette',
      redesignTip: 'Redesign Idea',
      openConverter: 'Open in Converter',
      viewReference: 'View original listing',
      rewriteBtn: 'Rewrite',
      copyAll: 'Copy All',
      copy: 'Copy',
      copyTags: 'Copy 13 Tags',
      titleField: 'Etsy SEO Title',
      tagsField: 'Etsy Tags (max 20 chars each)',
      descField: 'Listing Description',
      addTagPlaceholder: 'Add tag + Enter',
      copied: 'Copied',
      rewrittenOne: 'Listing rewritten',
      exportedCsv: 'CSV exported',
      exportedJson: 'Backup JSON saved',
      invalidBackup: 'Invalid backup file.',
      restoredCount: 'Restored listings',
      savedToLibrary: 'Saved to My Library',
    },
  },
  fr: {
    nav: {
      catalog: 'Catalogue',
      converter: 'Convertisseur',
      import: 'Studio Etsy',
      library: 'Ma Bibliothèque',
      history: 'Historique',
      formats: 'Formats',
      bag: 'Panier',
    },
    utility: {
      tagline: 'Conversion locale dans le navigateur · Sans inscription',
      language: 'Langue',
    },
    hero: {
      kicker: 'Studio & Boutique de Broderie Machine',
      title: 'Convertissez, simulez et collectionnez vos motifs brodés',
      subtitle:
        'Transformez vos fichiers PES, DST, JEF, EXP, VP3, PEC et XXX directement dans votre navigateur. Inspectez chaque fil, ajustez au cadre et exportez vos lots en ZIP.',
      ctaConverter: 'Ouvrir le Convertisseur',
      ctaCatalog: 'Voir le Catalogue',
      supportedLine: 'Formats pris en charge : PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    catalog: {
      title: 'Motifs Sélectionnés',
      subtitle: 'Motifs prêts à broder basés sur de véritables vecteurs de points. Téléchargez instantanément ou personnalisez dans le studio.',
      searchPlaceholder: 'Rechercher un motif, une catégorie, un cadre...',
      allCategories: 'Tous',
      categories: {
        botanical: 'Botanique',
        geometric: 'Géométrique',
        monogram: 'Monogramme',
        emblems: 'Emblèmes',
        borders: 'Bordures',
      },
      stitches: 'points',
      colors: 'couleurs',
      viewDetails: 'Voir',
      quickConvert: 'Ouvrir dans le Studio',
      addToBag: 'Ajouter au panier',
      addedToBag: 'Dans le panier',
      noResults: 'Aucun motif ne correspond à votre recherche.',
      clearSearch: 'Réinitialiser',
      studioPhoto: 'Lin Studio',
      liveStitches: 'Tracé des Points',
      hoopCompatibility: 'Cadres Recommandés',
      chooseFormat: 'Format Principal',
      openInConverter: 'Personnaliser dans le Studio',
      instantDownloadNote: 'Le téléchargement local inclut l’aperçu complet des points et la réexportation multi-format.',
      stitchPreviewLabel: 'Aperçu temps réel de la densité de points',
    },
    craftsmanship: {
      title: 'Pensé pour la broderie au quotidien',
      subtitle: 'Vos fichiers restent intégralement sur votre appareil.',
      items: [
        {
          title: '01. Conversion Binaire Précise',
          body: 'Lecture et écriture fidèles des formats Tajima DST, Brother PES/PEC, Janome JEF, Melco EXP et Husqvarna Viking VP3.',
        },
        {
          title: '02. Simulateur de Points en Direct',
          body: 'Animez le trajet de l’aiguille jusqu’à 10×, affichez les fils de saut, isolez les couleurs et vérifiez la taille du cadre.',
        },
        {
          title: '03. Lots, Transformations & ZIP',
          body: 'Pivotez, inversez, redimensionnez en millimètres et regroupez plusieurs fichiers convertis dans une seule archive ZIP.',
        },
      ],
    },
    converter: {
      title: 'Studio de Conversion',
      subtitle: 'Importez vos fichiers ou ouvrez un motif du catalogue pour l’inspecter, le transformer et le convertir.',
      dropTitle: 'Déposez vos fichiers de broderie ici',
      dropHint: 'Compatible .PES, .DST, .JEF, .EXP, .VP3, .PEC, .XXX (import par lot)',
      browseFiles: 'Choisir des fichiers',
      loadSample: 'Charger un exemple',
      batchQueue: 'File de conversion',
      filesCount: 'fichiers',
      addMore: 'Ajouter',
      clearQueue: 'Tout vider',
      noFileTitle: 'Prêt à analyser votre premier fichier',
      noFileBody: 'Déposez un ou plusieurs fichiers ci-dessus, chargez un exemple ou ouvrez un motif depuis le catalogue.',
      tabs: {
        transform: 'Transformer',
        threads: 'Fils',
        export: 'Exporter',
      },
      canvas: {
        play: 'Lire',
        pause: 'Pause',
        reset: 'Début',
        speed: 'Vitesse',
        jumps: 'Sauts',
        grid: 'Grille',
        hoop: 'Cadre',
        noHoop: 'Aucun',
        zoomIn: 'Zoom +',
        zoomOut: 'Zoom −',
        fit: 'Ajuster',
        fitsHoop: 'Tient dans le cadre',
        exceedsHoop: 'Dépasse le cadre',
        rotatedFits: 'Tient pivoté à 90°',
        stitchProgress: 'Point',
      },
      stats: {
        dimensions: 'Dimensions',
        stitches: 'Points',
        jumps: 'Sauts',
        colors: 'Couleurs',
      },
      transform: {
        rotation: 'Rotation',
        rotateLeft: 'Pivoter −90°',
        rotateRight: 'Pivoter +90°',
        flipHorizontal: 'Miroir H',
        flipVertical: 'Miroir V',
        resize: 'Taille & Échelle',
        widthMm: 'Largeur (mm)',
        heightMm: 'Hauteur (mm)',
        scalePercent: 'Échelle (%)',
        lockAspect: 'Conserver les proportions',
        centerOrigin: 'Centrer l’origine',
        resetAll: 'Réinitialiser',
        density: 'Densité des points',
        densityWider: 'Points espacés',
        densityTighter: 'Points serrés',
        avgSpacing: 'moy.',
      },
      threads: {
        title: 'Arrêts de Couleur',
        subtitle: 'Choisissez une nuance pour modifier le fil ou masquez une couche pour l’inspecter.',
        colorStop: 'Arrêt',
        hideLayer: 'Masquer',
        showLayer: 'Afficher',
        resetColors: 'Couleurs d’origine',
      },
      export: {
        targetFormats: 'Formats Cibles',
        selectAll: 'Tout cocher',
        singleDownload: 'Télécharger le fichier actif',
        batchZip: 'Convertir le lot en ZIP',
        applyToAll: 'Appliquer ces formats à toute la file',
        exporting: 'Création du ZIP...',
        savedNotice: 'Chaque conversion est enregistrée dans l’historique de votre navigateur.',
      },
      parseError: 'Impossible de lire le fichier',
    },
    bag: {
      title: 'Votre Panier',
      emptyTitle: 'Votre panier est vide',
      emptyBody: 'Parcourez le catalogue pour ajouter des motifs de broderie téléchargeables en plusieurs formats.',
      browseCatalog: 'Voir le Catalogue',
      remove: 'Retirer',
      formatLabel: 'Format',
      subtotal: 'Sous-total',
      emailLabel: 'E-mail de reçu (démo locale)',
      emailPlaceholder: 'vous@atelier.fr',
      checkoutButton: 'Valider la commande instantanée',
      demoNote: 'Commande simulée : aucun paiement réel n’est débité. Les fichiers réels sont immédiatement disponibles.',
      orderConfirmed: 'Commande confirmée',
      orderNumber: 'Commande',
      downloadNow: 'Télécharger',
      downloadAllZip: 'Tout télécharger en ZIP',
      continueShopping: 'Continuer la visite',
    },
    history: {
      title: 'Historique de Conversion',
      subtitle: 'Conservé localement dans votre navigateur pour re-télécharger ou rouvrir vos conversions passées.',
      searchPlaceholder: 'Filtrer par nom ou format...',
      clearAll: 'Effacer l’historique',
      emptyTitle: 'Aucune conversion enregistrée',
      emptyBody: 'Convertissez un motif dans le studio pour retrouver vos fichiers ici à tout moment.',
      startConverting: 'Ouvrir le Studio',
      colFile: 'Motif',
      colRoute: 'Conversion',
      colSize: 'Taille (mm)',
      colStitches: 'Points',
      colTransforms: 'Transformations',
      colDate: 'Date',
      colActions: 'Actions',
      redownload: 'Télécharger',
      reopen: 'Ouvrir',
      delete: 'Supprimer',
      unavailablePayload: 'Métadonnées sauvegardées sans copie binaire.',
    },
    formats: {
      title: 'Matrice de Compatibilité',
      subtitle: 'Guide des formats de broderie machine pris en charge par FilAtelier.',
      colFormat: 'Format',
      colMachines: 'Marques de Machines',
      colReadWrite: 'Support',
      colColors: 'Couleurs',
      colNotes: 'Notes Techniques',
      readWriteBoth: 'Lecture & Écriture',
      readOnly: 'Lecture seule',
      yesEmbedded: 'Intégrées',
      noExternal: 'Palette par défaut',
      vectorOut: 'Export vectoriel',
      ctaTitle: 'Besoin d’adapter un motif à un autre cadre ?',
      ctaBody: 'Importez votre fichier dans le studio pour le redimensionner, le pivoter et le convertir.',
      ctaBtn: 'Lancer le Studio',
    },
    footer: {
      rights: '© 2026 FilAtelier. Toutes les conversions sont exécutées localement.',
      note: 'PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    toast: {
      downloaded: 'Téléchargé',
      zipReady: 'Archive ZIP téléchargée',
      addedBag: 'Ajouté au panier',
      loadedStudio: 'Ouvert dans le Studio',
      clearedHistory: 'Historique effacé',
      publishedItems: 'Publiés dans le catalogue',
    },
    importer: {
      title: 'Importer depuis Etsy',
      subtitle:
        'Collez l’URL d’une boutique ou d’une fiche Etsy — ou importez votre export EtsyListingsDownload.csv — pour récupérer vos produits, les traduire en EN / FR / AR et les publier dans la boutique.',
      tabUrl: 'Lien Etsy',
      tabHtml: 'Code Source HTML',
      tabCsv: 'Export CSV Etsy',
      htmlLabel: 'Collez le code source HTML de la page Etsy',
      htmlPlaceholder: '<!doctype html> ... collez le code source complet (Ctrl+U / Cmd+Opt+U) de la boutique ou fiche Etsy',
      htmlSteps: '1. Ouvrez la page Etsy dans votre navigateur  ·  2. Faites Ctrl+U (ou Cmd+Opt+U) et copiez tout  ·  3. Collez ci-dessous ou importez un fichier .html',
      htmlParseBtn: 'Extraire les produits du HTML',
      htmlUploadFileBtn: 'Importer un fichier .html',
      htmlNoItems: 'Aucun produit Etsy détecté dans ce code HTML. Vérifiez que vous avez copié tout le code source (Ctrl+U).',
      htmlExtractedBanner: 'Produits extraits directement depuis le code source, localement dans votre navigateur.',
      urlLabel: 'URL de boutique ou fiche Etsy',
      urlPlaceholder: 'https://www.etsy.com/shop/VotreBoutique',
      urlHint: 'Prend en charge /shop/Nom et /listing/ID. Pour 100 % d’un grand catalogue, importez votre fichier CSV Etsy.',
      fetchBtn: 'Importer les produits',
      fetchingBtn: 'Importation...',
      csvDropTitle: 'Déposez votre EtsyListingsDownload.csv ici',
      csvDropHint: 'Depuis Etsy : Gestionnaire → Paramètres → Options → Télécharger les données',
      csvChooseBtn: 'Choisir un CSV',
      autoTranslateBtn: 'Traduire EN / FR / AR',
      translatingBtn: 'Traduction...',
      stagingTitle: 'Vérifier les produits importés',
      selectedCount: 'sélectionnés',
      selectAll: 'Tout cocher',
      deselectAll: 'Tout décocher',
      publishBtn: 'Publier la sélection dans le catalogue',
      clearStaging: 'Vider la liste',
      colInclude: 'Incl.',
      colTitle: 'Titre',
      colCategory: 'Catégorie',
      colPrice: 'Prix ($)',
      colPattern: 'Base points',
      colSource: 'Source',
      sourcesTitle: 'Sources vérifiées utilisées',
      noItemsFound: 'Aucune fiche publique trouvée pour ce lien. Etsy limite parfois l’accès externe : essayez d’importer votre fichier CSV Etsy.',
      publishedTitle: 'Produits importés publiés',
      publishedSubtitle: 'Ces articles sont visibles dans votre catalogue FilAtelier et prêts pour la conversion.',
      removeImported: 'Retirer',
      clearAllImported: 'Tout supprimer',
      viewStorefront: 'Voir le catalogue',
      importedBadge: 'Etsy',
      openOriginal: 'Voir sur Etsy',
      brandNamePlaceholder: 'Votre boutique (optionnel)',
      priceAdjustLabel: 'Prix %',
      rewriteAndSaveBtn: 'Réécrire pour Etsy & Sauvegarder',
      rewritingProgress: 'Réécriture',
      saveRawToLibraryBtn: 'Sauvegarder tel quel',
      viewLibraryBtn: 'Ouvrir Ma Bibliothèque',
    },
    library: {
      title: 'Ma Bibliothèque Etsy',
      subtitle: 'Toutes vos fiches Etsy réécrites et repensées restent sauvegardées ici, prêtes à copier, modifier, convertir en PES/DST ou exporter en CSV.',
      prepareMore: 'Ajouter',
      exportCsv: 'Exporter CSV',
      saveBackup: 'Sauvegarder',
      restoreBackup: 'Restaurer',
      emptyTitle: 'Votre bibliothèque est vide',
      emptyBody: 'Collez un code source Etsy dans Studio Etsy pour générer des titres SEO, 13 tags, descriptions et palettes — tout est enregistré ici.',
      goToStudio: 'Ouvrir Studio Etsy',
      searchPlaceholder: 'Rechercher titres, tags, notes...',
      clearAll: 'Tout vider',
      localStorageNote: 'Enregistré automatiquement dans ce navigateur. Utilisez Sauvegarder (.json) pour conserver une copie.',
      statuses: {
        all: 'Tous',
        draft: 'Brouillon',
        ready: 'Prêt',
        listed: 'Publié',
      },
      statusLabel: 'Statut',
      previewNew: 'Nouveau Design',
      previewOriginal: 'Référence',
      stitchBase: 'Base points',
      category: 'Catégorie',
      colorTheme: 'Palette',
      redesignTip: 'Idée de redesign',
      openConverter: 'Ouvrir dans le Studio',
      viewReference: 'Voir la fiche d’origine',
      rewriteBtn: 'Réécrire',
      copyAll: 'Tout copier',
      copy: 'Copier',
      copyTags: 'Copier les tags',
      titleField: 'Titre SEO Etsy',
      tagsField: 'Tags Etsy (20 car. max chacun)',
      descField: 'Description de la fiche',
      addTagPlaceholder: 'Ajouter tag + Entrée',
      copied: 'Copié',
      rewrittenOne: 'Fiche réécrite',
      exportedCsv: 'CSV exporté',
      exportedJson: 'Sauvegarde JSON créée',
      invalidBackup: 'Fichier de sauvegarde invalide.',
      restoredCount: 'Fiches restaurées',
      savedToLibrary: 'Enregistrées dans Ma Bibliothèque',
    },
  },
  ar: {
    nav: {
      catalog: 'الكتالوج',
      converter: 'المحول',
      import: 'استوديو Etsy',
      library: 'مكتبتي',
      history: 'السجل',
      formats: 'الصيغ',
      bag: 'السلة',
    },
    utility: {
      tagline: 'تحويل خاص داخل المتصفح مباشرة · بدون تسجيل حساب',
      language: 'اللغة',
    },
    hero: {
      kicker: 'استوديو ومتجر التطريز الآلي',
      title: 'حوّل ملفات التطريز، حاكِ الغرز، واكتشف تصاميم جاهزة',
      subtitle:
        'حوّل صيغ PES و DST و JEF و EXP و VP3 و PEC و XXX مباشرة داخل متصفحك. راقب ألوان الخيوط، عدّل المقاس ليناسب الإطار، وحمّل دفعات كاملة في ملف ZIP واحد.',
      ctaConverter: 'افتح المحوّل',
      ctaCatalog: 'تصفح الكتالوج',
      supportedLine: 'الصيغ المدعومة: PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    catalog: {
      title: 'التصاميم المميزة',
      subtitle: 'نقوش جاهزة للتطريز مدعومة بمسارات غرز حقيقية. أضفها للسلة للتحميل الفوري أو عدّلها مباشرة في الاستوديو.',
      searchPlaceholder: 'ابحث عن تصميم أو فئة أو إطار...',
      allCategories: 'الكل',
      categories: {
        botanical: 'نباتي',
        geometric: 'هندسي',
        monogram: 'مونوغرام',
        emblems: 'شعارات',
        borders: 'حواف',
      },
      stitches: 'غرزة',
      colors: 'ألوان',
      viewDetails: 'معاينة',
      quickConvert: 'فتح في المحول',
      addToBag: 'أضف إلى السلة',
      addedToBag: 'في السلة',
      noResults: 'لا توجد تصاميم مطابقة لبحثك.',
      clearSearch: 'إعادة ضبط الفلاتر',
      studioPhoto: 'صورة الكتان',
      liveStitches: 'مسار الغرز',
      hoopCompatibility: 'الإطارات المتوافقة',
      chooseFormat: 'الصيغة الأساسية',
      openInConverter: 'تخصيص في المحوّل',
      instantDownloadNote: 'يتضمن التحميل الفوري معاينة كاملة للغرز وإمكانية التصدير لعدة صيغ.',
      stitchPreviewLabel: 'معاينة فورية لكثافة الغرز',
    },
    craftsmanship: {
      title: 'مصمم لعمل الورش والمطرزين يومياً',
      subtitle: 'تبقى جميع ملفاتك على جهازك من لحظة الرفع حتى تحميل ZIP.',
      items: [
        {
          title: '01. تحويل ثنائي دقيق',
          body: 'قراءة وكتابة موثوقة لصيغ Tajima DST و Brother PES/PEC و Janome JEF و Melco EXP و Husqvarna Viking VP3.',
        },
        {
          title: '02. محاكي غرز مباشر',
          body: 'شاهد حركة الإبرة بسرعة تصل إلى 10×، أظهر خيوط القفز، اعزل كل لون، وتحقق من ملاءمة الإطار.',
        },
        {
          title: '03. تحويل جماعي وتصدير ZIP',
          body: 'دوّر واعكس وغيّر المقاس بالمليمتر، ثم اجمع عدة ملفات محوّلة بصيغ مختلفة داخل أرشيف ZIP واحد.',
        },
      ],
    },
    converter: {
      title: 'استوديو التحويل',
      subtitle: 'ارفع ملفات التطريز أو اختر تصميماً من الكتالوج للمعاينة والتعديل وتغيير الألوان والتحويل المحلي.',
      dropTitle: 'اسحب وأفلت ملفات التطريز هنا',
      dropHint: 'يدعم .PES, .DST, .JEF, .EXP, .VP3, .PEC, .XXX (يدعم الرفع الجماعي)',
      browseFiles: 'اختر ملفات',
      loadSample: 'تحميل تصميم تجريبي',
      batchQueue: 'قائمة الملفات',
      filesCount: 'ملفات',
      addMore: 'إضافة ملفات',
      clearQueue: 'مسح الكل',
      noFileTitle: 'جاهز لمعاينة أول ملف تطريز',
      noFileBody: 'أسقط ملفاً أو أكثر أعلاه، أو حمّل تصميماً تجريبياً، أو افتح أي نقش مباشرة من الكتالوج.',
      tabs: {
        transform: 'تحويل الشكل',
        threads: 'الخيوط',
        export: 'التصدير',
      },
      canvas: {
        play: 'تشغيل',
        pause: 'إيقاف',
        reset: 'إعادة',
        speed: 'السرعة',
        jumps: 'القفزات',
        grid: 'الشبكة',
        hoop: 'الإطار',
        noHoop: 'بدون',
        zoomIn: 'تكبير',
        zoomOut: 'تصغير',
        fit: 'ملاءمة',
        fitsHoop: 'يناسب الإطار',
        exceedsHoop: 'يتجاوز الإطار',
        rotatedFits: 'يناسب عند التدوير 90°',
        stitchProgress: 'غرزة',
      },
      stats: {
        dimensions: 'الأبعاد',
        stitches: 'الغرز',
        jumps: 'القفزات',
        colors: 'الألوان',
      },
      transform: {
        rotation: 'التدوير',
        rotateLeft: 'تدوير −90°',
        rotateRight: 'تدوير +90°',
        flipHorizontal: 'عكس أفقي',
        flipVertical: 'عكس عمودي',
        resize: 'المقاس والمقياس',
        widthMm: 'العرض (مم)',
        heightMm: 'الارتفاع (مم)',
        scalePercent: 'النسبة (%)',
        lockAspect: 'تثبيت التناسب',
        centerOrigin: 'توسيط التصميم',
        resetAll: 'إعادة الضبط',
        density: 'كثافة الغرز',
        densityWider: 'تباعد أكبر',
        densityTighter: 'تباعد أقل',
        avgSpacing: 'متوسط',
      },
      threads: {
        title: 'تدرجات ألوان الخيوط',
        subtitle: 'اختر لوناً لتغيير الخيط أو أخفِ طبقة لمراجعة تفاصيلها.',
        colorStop: 'لون',
        hideLayer: 'إخفاء',
        showLayer: 'إظهار',
        resetColors: 'استعادة الألوان الأصلية',
      },
      export: {
        targetFormats: 'الصيغ المطلوبة',
        selectAll: 'تحديد الكل',
        singleDownload: 'تحميل الملف الحالي',
        batchZip: 'تحويل القائمة وتحميل ZIP',
        applyToAll: 'تطبيق الصيغ على جميع ملفات القائمة',
        exporting: 'جاري إنشاء ZIP...',
        savedNotice: 'يتم حفظ سجل التحويلات تلقائياً في متصفحك.',
      },
      parseError: 'تعذّر قراءة الملف',
    },
    bag: {
      title: 'سلة المشتريات',
      emptyTitle: 'السلة فارغة حالياً',
      emptyBody: 'تصفح الكتالوج لإضافة تصاميم تطريز جاهزة للتحميل بعدة صيغ.',
      browseCatalog: 'تصفح الكتالوج',
      remove: 'حذف',
      formatLabel: 'الصيغة',
      subtotal: 'المجموع',
      emailLabel: 'البريد الإلكتروني للإيصال (تجريبي)',
      emailPlaceholder: 'you@atelier.com',
      checkoutButton: 'إتمام الطلب الفوري',
      demoNote: 'متجر تجريبي: لا يتم خصم أي مبلغ حقيقي وتُتاح ملفات التطريز فوراً للتحميل.',
      orderConfirmed: 'تم تأكيد الطلب',
      orderNumber: 'رقم الطلب',
      downloadNow: 'تحميل',
      downloadAllZip: 'تحميل الكل كـ ZIP',
      continueShopping: 'متابعة التصفح',
    },
    history: {
      title: 'سجل التحويلات',
      subtitle: 'محفوظ محلياً داخل متصفحك لإعادة تحميل أو فتح أي عملية تحويل سابقة.',
      searchPlaceholder: 'ابحث باسم الملف أو الصيغة...',
      clearAll: 'مسح السجل',
      emptyTitle: 'لا توجد تحويلات مسجلة بعد',
      emptyBody: 'حوّل أي ملف تطريز في الاستوديو ليظهر هنا للرجوع إليه في أي وقت.',
      startConverting: 'افتح المحوّل',
      colFile: 'التصميم',
      colRoute: 'التحويل',
      colSize: 'المقاس (مم)',
      colStitches: 'الغرز',
      colTransforms: 'التعديلات',
      colDate: 'التاريخ',
      colActions: 'إجراءات',
      redownload: 'تحميل',
      reopen: 'فتح',
      delete: 'حذف',
      unavailablePayload: 'تم حفظ البيانات الوصفية فقط لهذا الملف الكبير.',
    },
    formats: {
      title: 'جدول توافق الصيغ',
      subtitle: 'دليل سريع لصيغ التطريز الآلي المدعومة في FilAtelier.',
      colFormat: 'الصيغة',
      colMachines: 'أنواع الماكينات',
      colReadWrite: 'الدعم',
      colColors: 'الألوان',
      colNotes: 'ملاحظات تقنية',
      readWriteBoth: 'قراءة وكتابة',
      readOnly: 'قراءة فقط',
      yesEmbedded: 'مدمجة',
      noExternal: 'لوحة افتراضية',
      vectorOut: 'معاينة متجهة',
      ctaTitle: 'هل تحتاج لتعديل تصميم ليناسب إطاراً مختلفاً؟',
      ctaBody: 'ارفع ملفك مباشرة في الاستوديو لتغيير الحجم والتدوير والتصدير لجميع الصيغ الشائعة.',
      ctaBtn: 'ابدأ في الاستوديو',
    },
    footer: {
      rights: '© 2026 FilAtelier. تتم جميع التحويلات محلياً داخل متصفحك.',
      note: 'PES · DST · JEF · EXP · VP3 · PEC · XXX · SVG',
    },
    toast: {
      downloaded: 'تم التحميل',
      zipReady: 'تم تحميل ملف ZIP',
      addedBag: 'تمت الإضافة إلى السلة',
      loadedStudio: 'تم الفتح في الاستوديو',
      clearedHistory: 'تم مسح السجل',
      publishedItems: 'تم النشر في الكتالوج',
    },
    importer: {
      title: 'استيراد المنتجات من Etsy',
      subtitle:
        'الصق رابط متجر أو منتج على Etsy — أو ارفع ملف EtsyListingsDownload.csv — لسحب المنتجات وترجمتها تلقائياً إلى الإنجليزية والفرنسية والعربية ونشرها في متجرك.',
      tabUrl: 'رابط Etsy',
      tabHtml: 'كود الصفحة HTML',
      tabCsv: 'ملف CSV من Etsy',
      htmlLabel: 'الصق الكود المصدري (Page Source) لصفحة Etsy',
      htmlPlaceholder: '<!doctype html> ... الصق كود الصفحة الكامل (Ctrl+U / Cmd+Opt+U) من صفحة المتجر أو المنتج على Etsy',
      htmlSteps: '1. افتح صفحة Etsy في المتصفح  ·  2. اضغط Ctrl+U (أو كليك يمين → عرض مصدر الصفحة) وانسخ الكل  ·  3. الصقه هنا أو ارفع ملف .html',
      htmlParseBtn: 'استخراج المنتجات من الكود',
      htmlUploadFileBtn: 'رفع ملف .html',
      htmlNoItems: 'لم يتم العثور على منتجات داخل هذا الكود. تأكد من نسخ الكود المصدري الكامل للصفحة (Ctrl+U) بعد اكتمال تحميلها.',
      htmlExtractedBanner: 'تم استخراج المنتجات مباشرة من كود الصفحة محلياً داخل متصفحك.',
      urlLabel: 'رابط المتجر أو المنتج على Etsy',
      urlPlaceholder: 'https://www.etsy.com/shop/YourShopName',
      urlHint: 'يدعم روابط /shop/Name و /listing/ID. لاستيراد 100% من المنتجات في المتاجر الكبيرة استخدم ملف CSV الرسمي من Etsy.',
      fetchBtn: 'سحب المنتجات',
      fetchingBtn: 'جاري السحب...',
      csvDropTitle: 'اسحب وأفلت ملف EtsyListingsDownload.csv هنا',
      csvDropHint: 'من Etsy: مدير المتجر ← الإعدادات ← الخيارات ← تنزيل البيانات',
      csvChooseBtn: 'اختر ملف CSV',
      autoTranslateBtn: 'ترجمة تلقائية EN / FR / AR',
      translatingBtn: 'جاري الترجمة...',
      stagingTitle: 'مراجعة المنتجات المستوردة',
      selectedCount: 'محدد',
      selectAll: 'تحديد الكل',
      deselectAll: 'إلغاء التحديد',
      publishBtn: 'نشر المحدد في الكتالوج',
      clearStaging: 'مسح القائمة',
      colInclude: 'تضمين',
      colTitle: 'اسم المنتج',
      colCategory: 'الفئة',
      colPrice: 'السعر ($)',
      colPattern: 'نمط الغرز',
      colSource: 'المصدر',
      sourcesTitle: 'المصادر المعتمدة',
      noItemsFound: 'لم يتم العثور على منتجات عامة متاحة عبر هذا الرابط. أحياناً يقيّد Etsy الجلب الخارجي، لذا يمكنك رفع ملف EtsyListingsDownload.csv للاستيراد الكامل فوراً.',
      publishedTitle: 'المنتجات المستوردة والمنشورة',
      publishedSubtitle: 'هذه المنتجات ظاهرة الآن في متجر FilAtelier وجاهزة للمعاينة والتحويل والتحميل.',
      removeImported: 'حذف',
      clearAllImported: 'حذف جميع المستوردة',
      viewStorefront: 'عرض في الكتالوج',
      importedBadge: 'Etsy',
      openOriginal: 'فتح في Etsy',
      brandNamePlaceholder: 'اسم متجرك (اختياري)',
      priceAdjustLabel: 'تعديل السعر %',
      rewriteAndSaveBtn: 'إعادة الصياغة لـ Etsy وحفظ',
      rewritingProgress: 'جاري الإعداد',
      saveRawToLibraryBtn: 'حفظ كما هو في مكتبتي',
      viewLibraryBtn: 'افتح مكتبتي',
    },
    library: {
      title: 'مكتبتي لمنتجات Etsy',
      subtitle: 'كل المنتجات التي أعدّها الاستوديو تبقى محفوظة هنا جاهزة للنسخ والتعديل وتغيير الألوان أو التصدير كملف CSV.',
      prepareMore: 'إعداد المزيد',
      exportCsv: 'تصدير CSV',
      saveBackup: 'نسخة احتياطية',
      restoreBackup: 'استعادة',
      emptyTitle: 'مكتبتك المحفوظة فارغة',
      emptyBody: 'الصق كود صفحة Etsy في استوديو Etsy لإعادة صياغة العناوين و13 وسم والوصف والألوان — كل شيء يُحفظ هنا تلقائياً.',
      goToStudio: 'افتح استوديو Etsy',
      searchPlaceholder: 'ابحث في العناوين والوسوم...',
      clearAll: 'مسح المكتبة',
      localStorageNote: 'يُحفظ تلقائياً داخل هذا المتصفح. يمكنك تنزيل نسخة احتياطية (.json) في أي وقت.',
      statuses: {
        all: 'الكل',
        draft: 'مسودة',
        ready: 'جاهز',
        listed: 'منشور',
      },
      statusLabel: 'الحالة',
      previewNew: 'التصميم الجديد',
      previewOriginal: 'المرجع',
      stitchBase: 'نمط الغرز',
      category: 'الفئة',
      colorTheme: 'لوحة الألوان',
      redesignTip: 'فكرة تطوير التصميم',
      openConverter: 'فتح في المحوّل',
      viewReference: 'عرض المنتج الأصلي',
      rewriteBtn: 'إعادة صياغة',
      copyAll: 'نسخ الكل',
      copy: 'نسخ',
      copyTags: 'نسخ 13 وسم',
      titleField: 'عنوان Etsy SEO',
      tagsField: 'وسوم Etsy (20 حرف كحد أقصى)',
      descField: 'وصف المنتج',
      addTagPlaceholder: 'أضف وسم + Enter',
      copied: 'تم النسخ',
      rewrittenOne: 'تمت إعادة صياغة المنتج',
      exportedCsv: 'تم تصدير ملف CSV',
      exportedJson: 'تم حفظ النسخة الاحتياطية',
      invalidBackup: 'ملف النسخة الاحتياطية غير صالح.',
      restoredCount: 'تمت استعادة المنتجات',
      savedToLibrary: 'تم الحفظ في مكتبتي',
    },
  },
};
