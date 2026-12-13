"""Rebuild the offline latent semantic index from the published Vietnamese sector cards."""
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1] / 'apps/editor/src/taki'
cards = [c for c in json.loads((root/'catalog.vi.json').read_text()) if c['key'].startswith('vn:nganh-')]
aliases = [
    'khóa học đào tạo trí tuệ nhân tạo chatbot AI CEO workshop', 'cafe cà phê quán barista latte',
    'bakery tiệm bánh kem pastry', 'nhà hàng ăn uống đặt bàn buffet menu',
    'địa ốc bất động sản căn hộ nhà đất', 'du lịch tour hành trình khám phá',
    'khách sạn homestay nghỉ dưỡng phòng nghỉ', 'thời trang quần áo phụ kiện giày',
    'spa chăm sóc cá nhân làm đẹp salon tóc', 'thể thao gym thể hình chạy bộ',
    'nội thất phòng khách thiết kế nhà', 'nông sản rau củ quả trái cây',
    'hoa tươi bó hoa florist', 'phần mềm công nghệ ứng dụng SaaS',
    'nghệ thuật mỹ thuật hội họa thủ công', 'sự kiện hội nghị âm nhạc sân khấu',
    'nhân sự tuyển dụng việc làm', 'học tiếng anh ngoại ngữ giao tiếp',
    'cộng đồng thiện nguyện tình nguyện', 'nhiếp ảnh chụp hình studio máy ảnh',
]

def features(value):
    plain = unicodedata.normalize('NFD', value.lower().replace('đ','d'))
    words = re.findall(r'[a-z0-9]+', ''.join(c for c in plain if not unicodedata.combining(c)))
    return words + ['_'.join(pair) for pair in zip(words, words[1:])]

rows = []
for card in cards:
    sector = int(card['slug'].split('-')[1]) - 1
    rows.append(Counter(features(' '.join([card['name']]*2 + [card['original'], aliases[sector]]))))
terms = sorted(set().union(*rows))
matrix = np.array([[r[t] for t in terms] for r in rows], dtype=float)
idf = np.log((1+len(cards))/(1+(matrix>0).sum(axis=0)))+1
matrix = np.log1p(matrix)*idf
matrix /= np.linalg.norm(matrix, axis=1, keepdims=True)
_, _, basis = np.linalg.svd(matrix, full_matrices=False)
projection = basis[:48].T
documents = matrix @ projection
documents /= np.linalg.norm(documents, axis=1, keepdims=True)
def quantize(array):
    return np.rint(array*1000).astype(int).tolist()
model = dict(keys=[c['key'] for c in cards], terms=terms, idf=quantize(idf),
             projection=quantize(projection), documents=quantize(documents))
(root/'brief-model.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
