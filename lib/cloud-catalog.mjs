export const clouds = [
  {id:"gcp", name:"Google Cloud（GCP）", sourceName:"Google Cloud Service Health",
    publicStatus:"https://status.cloud.google.com/?hl=ja",
    links:[
      ["プロジェクト一覧","https://console.cloud.google.com/cloud-resource-manager"],
      ["プロジェクトの障害","https://console.cloud.google.com/servicehealth"],
      ["請求","https://console.cloud.google.com/billing"],
      ["menute プロジェクト","https://console.cloud.google.com/home/dashboard?project=menute"],
    ]},
  {id:"aws", name:"AWS", sourceName:"AWS Health",
    publicStatus:"https://health.aws.amazon.com/health/status",
    links:[
      ["AWS コンソール","https://console.aws.amazon.com/"],
      ["アカウントの障害・メンテナンス","https://health.console.aws.amazon.com/health/home"],
      ["請求とコスト","https://console.aws.amazon.com/billing/home"],
    ]},
];
