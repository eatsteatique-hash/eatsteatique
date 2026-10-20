<?php
namespace App\Http\Requests;
use Illuminate\Foundation\Http\FormRequest;
use App\Rules\AllowedImageHost;
class StoreAnnouncementRequest extends FormRequest { public function authorize():bool{return true;} public function rules():array{return ['title'=>['required','string','max:150'],'body'=>['required','string'],'type'=>['required','in:news,promo,menu_update,closure'],'image_url'=>['nullable','url','max:255',new AllowedImageHost],'is_pinned'=>['sometimes','boolean'],'published_at'=>['nullable','date'],'expires_at'=>['nullable','date','after:published_at']];} }
